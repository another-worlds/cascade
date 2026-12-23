// The way of the trains «Виток» (showcase stage 11): from the station's halt
// through a tunnel in the cargo district, down a glazed tube under the
// station's belly, through the hull of the ring, and round the night city on
// its inner side. Everything is swept along the line itself (line.mjs), so the
// beam is always under the car.
//
//   tunnel   walls, ribs, pipes; its lamps are baked into the vertices here:
//            nobody sees it but from a car or the halt
//   tube     hoops, bars and panes in open space, lit by the sun
//   gate     a curtain of lit air in the hull. The ring is a closed world of its
//            own (view.mjs, `sealed`): the eyes change worlds in this plane
//   inside   the beam, its hangers from the ceiling and pylons by the ramp
import * as THREE from 'three';
import {Soup, mad, sub, norm, cross} from './soup.mjs';
import {cached} from './places.mjs';

const BEAM = [[-0.62, -0.80], [0.62, -0.80], [0.62, -2.05], [0.42, -2.45], [-0.42, -2.45], [-0.62, -2.05]];
/** The tunnel's inside, the tube's ribs: right, up from the car's floor, counter-clockwise as the car sees it going away. */
const HALL = [[-2.7, -3.5], [2.7, -3.5], [3.9, -2.3], [3.9, 3.3], [2.5, 5.0], [-2.5, 5.0], [-3.9, 3.3], [-3.9, -2.3]];
const PLATFORM = [[-2.7, -3.5], [1.9, -3.5], [1.9, -0.3], null, [1.9, 5.0], [-2.5, 5.0], [-3.9, 3.3], [-3.9, -2.3]];
const WIDE = [[-7.2, -4.2], [7.2, -4.2], [9.3, -2.2], [9.3, 3.0], [6.4, 5.4], [-6.4, 5.4], [-9.3, 3.0], [-9.3, -2.2]];
const HULL = 0x596069, DARK = 0x24282e, STEEL = 0x3b4149, PALE = 0x9aa2a8, ORANGE = 0xb4561c, BRASS = 0x7a5a30;
const WARM = [1.0, 0.56, 0.24], COLD = [0.55, 0.80, 1.0], ROSE = [1.0, 0.22, 0.50], CYAN = [0.20, 0.75, 1.0];

const solid = () => cached('mat:track-solid', () => new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.62, metalness: 0.3, side: THREE.DoubleSide}));
const basic = () => cached('mat:track-lit', () => new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide}));
const panes = () => cached('mat:track-glass', () => new THREE.MeshStandardMaterial({color: 0x1c262c, roughness: 0.04, metalness: 0, envMapIntensity: 0.35, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide}));
const curtain = () => cached('mat:track-curtain', () => {
  const m = new THREE.ShaderMaterial({
    uniforms: {uT: {value: 0}}, side: THREE.DoubleSide,
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 q; uniform float uT;
void main() {
#include <logdepthbuf_fragment>
  // Bands of light that sink through a violet haze; brighter toward the edge where the emitters are.
  float e = max(abs(q.x) / 9.3, abs(q.y - 0.6) / 4.8);
  float b = 0.5 + 0.5 * sin(q.y * 5.0 + uT * 3.0 + sin(q.x * 0.7 + uT)), w = 0.5 + 0.5 * sin(q.x * 1.3 - uT * 0.7);
  vec3 c = mix(vec3(0.10, 0.055, 0.16), vec3(0.42, 0.13, 0.30), 0.35 * b * w) + vec3(0.20, 0.75, 1.0) * smoothstep(0.86, 1.0, e) * 1.6;
  gl_FragColor = vec4(c, 1.0);
}`,
  });
  m.userData.air = false;
  return m;
});

/** Light of lamps on every vertex of a soup: its colours are the paint, the result is what is seen. lamps: [[x, y, z], [r, g, b] · power]. */
function bake(soup, lamps, far = 17) {
  const {p, n, c} = soup, cell = new Map(), key = (x, z) => `${Math.floor(x / far)},${Math.floor(z / far)}`;
  for (const l of lamps) { const k = key(l[0][0], l[0][2]); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(l); }
  for (let i = 0; i < p.length; i += 3) {
    let r = 0.012, g = 0.014, b = 0.019;
    const X = Math.floor(p[i] / far), Z = Math.floor(p[i + 2] / far);
    for (let a = -1; a <= 1; a++) for (let d = -1; d <= 1; d++) for (const [q, k] of cell.get(`${X + a},${Z + d}`) ?? []) {
      const x = q[0] - p[i], y = q[1] - p[i + 1], z = q[2] - p[i + 2], e = x * x + y * y + z * z, l = Math.sqrt(e);
      if (l > far) continue;
      const f = (0.12 + 0.88 * Math.max(0, (x * n[i] + y * n[i + 1] + z * n[i + 2]) / (l || 1))) / (e + 0.8) * (1 - l / far);
      r += k[0] * f; g += k[1] * f; b += k[2] * f;
    }
    c[i] *= r; c[i + 1] *= g; c[i + 2] *= b;
  }
}

/**
 * @param line the line itself, group the station, root what is drawn only inside the ring
 * @param ring its geometry (ring.mjs)
 * @returns {gates: the planes in which the eyes change worlds, update(t)}
 */
export function buildRingTrack(line, group, root, ring) {
  const D = ring.data, L = line.length, back = (o) => o.f.map((v) => -v);
  const P = (o, r, u, f = 0) => mad(o.p, o.r, r, o.u, u, o.f, f);
  const add = (soup, mat, name, to, extra = {}) => { if (!soup.i.length) return null; const m = soup.mesh(mat, name); Object.assign(m.userData, extra); to.add(m); return m; };
  /** The metre of the line where test(pose) becomes true, from s0 on. */
  const find = (s0, test) => { let a = s0; while (!test(line.pose(a))) a += 4; let lo = a - 4, hi = a; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (test(line.pose(m))) hi = m; else lo = m; } return hi; };
  const halt = line.stops[0].s, r = (o) => ring.radius(o.p);
  const mouthGo = find(halt + 20, (o) => o.p[1] < -21), joinGo = find(mouthGo, (o) => o.p[2] < -300), gateIn = find(joinGo, (o) => r(o) < D.floor);
  const gateOut = find(gateIn + 400, (o) => r(o) > D.floor), joinBack = find(gateOut, (o) => o.p[2] > -300), mouthBack = find(joinBack, (o) => o.p[1] > -21), end = halt + L;

  /** A profile pulled along the poses: quads whose light side looks inward (way 1) or outward (-1). null in a profile: an open side after the point before it. */
  const sweep = (soup, profile, poses, way = 1, cut = 1) => {
    for (let k = 1; k < poses.length; k++) {
      const a = poses[k - 1], b = poses[k];
      profile.forEach((v, j) => {
        const w = profile[(j + 1) % profile.length];
        if (!v || !w) return;
        const m = Math.max(1, Math.round(Math.hypot(w[0] - v[0], w[1] - v[1]) / cut));
        for (let i = 0; i < m; i++) {
          const x = [v[0] + (w[0] - v[0]) * i / m, v[1] + (w[1] - v[1]) * i / m], y = [v[0] + (w[0] - v[0]) * (i + 1) / m, v[1] + (w[1] - v[1]) * (i + 1) / m];
          if (way > 0) soup.quad(P(a, ...x), P(a, ...y), P(b, ...y), P(b, ...x)); else soup.quad(P(a, ...y), P(a, ...x), P(b, ...x), P(b, ...y));
        }
      });
    }
  };
  const poses = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({length: n + 1}, (_, i) => line.pose(a + (b - a) * i / n)); };
  /** A frame round the way: a bar on every side of the profile, `out` metres outside of it, d deep and w along the way. */
  const hoop = (soup, o, profile, w, d, out = 0) => profile.forEach((v, j) => {
    const q = profile[(j + 1) % profile.length];
    if (!v || !q) return;
    const X = norm(sub(P(o, ...q), P(o, ...v))), Z = o.f, Y = cross(Z, X), mid = [(v[0] + q[0]) / 2, (v[1] + q[1]) / 2];
    soup.box(mad(P(o, ...mid), Y, out), X, Y, Z, Math.hypot(q[0] - v[0], q[1] - v[1]) / 2 + d * 0.5, d / 2, w / 2);
  });
  const beam = (soup, list) => { soup.tint(HULL); BEAM.forEach((v, j) => { const w = BEAM[(j + 1) % BEAM.length]; for (let k = 1; k < list.length; k++) { const a = list[k - 1], b = list[k]; soup.quad(P(a, ...v), P(a, ...w), P(b, ...w), P(b, ...v)); } }); };

  // ---- the tunnel in the district: down on both sides of the halt
  {
    const walls = new Soup(), lit = new Soup(), out = new Soup(), lamps = [];
    const s0 = mouthBack, s1 = mouthGo + L, E = 17.75;
    const zone = (s) => (Math.abs(s - end) < E ? PLATFORM : HALL);
    const cuts = [s0, end - E, end + E, s1];
    for (let i = 0; i < 3; i++) {
      const a = cuts[i], b = cuts[i + 1], prof = zone((a + b) / 2), list = poses(a, b, 1.6);
      walls.tint(0x6a717a);
      sweep(walls, prof, list, 1, 1.1);
      beam(walls, poses(a, b, 3));
      // Mains and trays along the walls.
      for (const [x, y, rr, c] of [[-3.55, -1.2, 0.17, BRASS], [-3.55, -0.75, 0.12, STEEL], [-3.6, 2.7, 0.14, PALE], ...(prof === HALL ? [[3.55, -1.3, 0.2, STEEL], [3.55, -0.8, 0.11, ORANGE], [3.6, 2.8, 0.12, BRASS]] : [])]) {
        const l = poses(a, b, 3.2); walls.tint(c);
        for (let k = 1; k < l.length; k++) walls.tube(P(l[k - 1], x, y), P(l[k], x, y), rr, 6);
      }
    }
    // Where the wall steps aside for the platform.
    for (const [s, e] of [[end - E, -1], [end + E, 1]]) { const o = line.pose(s); walls.tint(HULL); const q = [P(o, 1.9, -3.5), P(o, 3.9, -3.5), P(o, 3.9, 5.0), P(o, 1.9, 5.0)]; if (e > 0) walls.quad(...q); else walls.quad(q[1], q[0], q[3], q[2]); }
    let k = 0;
    for (let s = s0 + 3; s < s1 - 1; s += 8, k++) {
      const o = line.pose(s), stop = Math.abs(s - end) < E, side = [-1, ...(stop ? [] : [1])];
      if (Math.abs(Math.abs(s - end) - E) > 0.6) { walls.tint(DARK); hoop(walls, o, stop ? PLATFORM : HALL, 0.5, 0.36, 0); }
      const m = line.pose(s + 4), tone = k % 3 === 1 ? COLD : WARM;
      if (s + 4 > s1 - 1) break;
      for (const e of side) {
        // A shaded lamp under the slant of the ceiling.
        const c = P(m, e * 3.0, 3.75);
        walls.tint(DARK).box(mad(c, m.u, 0.12, m.r, e * 0.1), m.r, m.u, back(m), 0.34, 0.09, 0.85);
        lit.col = tone.map((v) => v * 5.5); lit.box(c, m.r, m.u, back(m), 0.24, 0.035, 0.72);
        lamps.push([mad(c, m.u, -0.25), tone.map((v) => v * 26)]);
      }
      // A line of small red lamps at the foot, the way out by foot.
      if (k % 2) { lit.col = [3.2, 0.35, 0.10]; for (const e of side) lit.box(P(m, e * 3.86, -1.9), m.r, m.u, back(m), 0.03, 0.05, 0.3); lamps.push([P(m, -3.5, -1.9), [1.6, 0.16, 0.05]]); }
      // Cabinets, a louvre, a hatch between the ribs.
      if (k % 3 === 0) { walls.tint(STEEL).box(P(m, -3.7, 0.9), m.r, m.u, back(m), 0.24, 1.0, 1.3); walls.tint(ORANGE).box(P(m, -3.45, 1.75), m.r, m.u, back(m), 0.02, 0.06, 1.2); }
      if (k % 3 === 1) { walls.tint(DARK).box(P(m, -3.8, 1.1), m.r, m.u, back(m), 0.12, 1.1, 1.7); walls.tint(PALE); for (let i = 0; i < 6; i++) walls.box(P(m, -3.66, 0.2 + i * 0.34), m.r, m.u, back(m), 0.05, 0.05, 1.6); }
      if (k % 3 === 2) { walls.tint(PALE).box(P(m, -3.8, 0.0), m.r, m.u, back(m), 0.1, 1.5, 0.7); lit.col = [1.2, 3.4, 2.2]; lit.box(P(m, -3.68, 1.75), m.r, m.u, back(m), 0.02, 0.08, 0.45); }
    }
    bake(walls, lamps);
    // Its shell, where it comes out of the district's floor, and the lit mouths.
    const shell = HALL.map(([x, y]) => [x * 1.14, y > 0 ? y + 0.55 : y - 0.55]);
    for (const [a, b] of [[mouthGo - 46, mouthGo], [mouthBack, mouthBack + 46]]) {
      out.tint(HULL); sweep(out, shell, poses(a, b, 4), -1, 9);
      out.tint(DARK); for (const o of poses(a, b, 9)) hoop(out, o, shell, 0.9, 0.5, 0);
    }
    for (const s of [mouthGo, mouthBack]) { const o = line.pose(s); out.tint(PALE); hoop(out, o, shell, 1.6, 1.1, 0.1); lit.col = WARM.map((v) => v * 4); hoop(lit, line.pose(s + (s === mouthGo ? 0.85 : -0.85)), shell, 0.06, 0.16, 0.1); }
    add(walls, basic(), 'track:tunnel', group, {noCast: true}); add(lit, basic(), 'track:tunnel-lamps', group, {noCast: true}); add(out, solid(), 'track:shell', group);
  }

  // ---- the tubes in open space
  const tube = (name, list, profile, {beams = [], every = 1, from = 0, sun = true} = {}) => {
    const s = new Soup(), lit = new Soup(), glass = new Soup(), n = profile.length;
    s.tint(PALE);
    for (let k = 1; k < list.length; k++) {
      const a = list[k - 1], b = list[k];
      profile.forEach((v, j) => {
        const w = profile[(j + 1) % n], c = [(v[0] + w[0]) / 2, (v[1] + w[1]) / 2];
        // A bar along each corner, a brace over every other side, a pane.
        s.tint(j % 2 ? PALE : STEEL).bar(P(a, ...v), P(b, ...v), 0.14, 0.14, a.u);
        if ((k + j) % 2 === 0) s.tint(STEEL).bar(P(a, ...v), P(b, ...w), 0.05, 0.05, a.u);
        glass.quad(P(a, ...v), P(b, ...v), P(b, ...w), P(a, ...w));
        void c;
      });
      // Two lines of light under the roof: long, so nothing flickers past the windows.
      for (const j of [4, 5]) { lit.col = (from + k) % 4 === 0 ? COLD.map((v) => v * 2.4) : WARM.map((v) => v * 2.6); const v = profile[j], q = [v[0] * 0.94, v[1] - 0.24]; const A = P(a, ...q, 0.5), B = P(b, ...q, -0.5); lit.bar(A, B, 0.10, 0.05, a.u); }
      // A service way on one side.
      s.tint(DARK).bar(P(a, profile[7][0] + 0.7, -2.3), P(b, profile[7][0] + 0.7, -2.3), 0.55, 0.05, a.u);
      s.tint(BRASS).bar(P(a, profile[7][0] + 1.25, -1.2), P(b, profile[7][0] + 1.25, -1.2), 0.03, 0.03, a.u);
    }
    list.forEach((o, k) => {
      if (k % every) return;
      const big = (from + k) % 6 === 0;
      s.tint(big ? HULL : DARK); hoop(s, o, profile, big ? 1.1 : 0.45, big ? 0.7 : 0.4, 0.1);
      // What the beams lie on.
      for (const x of beams) { s.tint(DARK).box(P(o, x, -2.9), o.r, o.u, back(o), 0.5, 0.5, 0.3); s.tint(STEEL).bar(P(o, x - 2.3, -3.6), P(o, x + 2.3, -3.6), 0.14, 0.18, o.f); }
      if (big) for (const e of [-1, 1]) { lit.col = e < 0 ? [3.4, 0.3, 0.2] : [0.3, 3.2, 1.2]; lit.box(P(o, e * (Math.abs(profile[3][0]) + 0.6), 0.4), o.r, o.u, back(o), 0.1, 0.24, 0.24); }
    });
    add(s, solid(), `track:${name}`, group, {noCast: !sun}); add(lit, basic(), `track:${name}-lamps`, group, {noCast: true});
    const g = add(glass, panes(), `track:${name}-glass`, group, {noCast: true}); if (g) g.renderOrder = 2;
  };
  tube('go', poses(mouthGo, joinGo, 6), HALL, {beams: [0]});
  tube('back', poses(joinBack, mouthBack, 6), HALL, {beams: [0]});
  // Both ways in one tube: its middle runs between them.
  const middle = (o) => ({...o, p: [0, o.p[1], o.p[2]]}), lane = D.tube.lane, N = 4, sleeve = find(joinGo, (o) => r(o) < D.out + 44);
  for (let i = 0; i < N; i++) {
    const a = joinGo + (sleeve - joinGo) * i / N, b = joinGo + (sleeve - joinGo) * (i + 1) / N;
    tube(`way:${i}`, poses(a, b, 12).map(middle), WIDE, {beams: [-lane, lane], from: i * 6});
  }
  // The node where the two single tubes meet.
  {
    const s = new Soup(), lit = new Soup(), a = line.pose(joinGo), o = middle(a), big = WIDE.map(([x, y]) => [x * 1.35, y * 1.5 + (y > 0 ? 0.6 : -0.6)]);
    s.tint(HULL); sweep(s, big, [-7, 7].map((q) => ({...o, p: mad(o.p, o.f, q)})), -1, 30);
    s.tint(PALE); for (const q of [-7, 0, 7]) hoop(s, {...o, p: mad(o.p, o.f, q)}, big, 1.2, 0.9, 0.1);
    s.tint(DARK); sweep(s, WIDE, [-7, 7].map((q) => ({...o, p: mad(o.p, o.f, q)})), 1, 30);
    for (const e of [-1, 1]) {
      // Its faces round the ways, a truss to the station's belly.
      const F = {...o, p: mad(o.p, o.f, e * 7)};
      s.tint(HULL); big.forEach((v, j) => { const w = big[(j + 1) % 8], x = WIDE[j], y = WIDE[(j + 1) % 8]; const q = [P(F, ...v), P(F, ...w), P(F, ...y), P(F, ...x)]; if (e < 0) s.quad(...q); else s.quad(q[1], q[0], q[3], q[2]); });
      s.tint(STEEL); for (const x of [-9, 9]) s.bar(P(F, x, big[4][1]), [x * 1.4, -16, F.p[2]], 0.7, 0.7); lit.col = WARM.map((v) => v * 3); hoop(lit, {...F, p: mad(F.p, F.f, e * 0.62)}, big, 0.05, 0.2, 0.1);
    }
    add(s, solid(), 'track:node', group); add(lit, basic(), 'track:node-lamps', group, {noCast: true});
  }

  // ---- the sleeve through the hull and the curtain of air
  const gates = [], g0 = line.pose(gateIn), mid = middle(g0);
  {
    const inner = new Soup(), lit = new Soup(), out = new Soup(), lamps = [], list = poses(sleeve, gateIn, 4).map(middle);
    inner.tint(0x5c5a68); sweep(inner, WIDE, list, 1, 1.5);
    list.forEach((o, k) => {
      if (k % 2 || k >= list.length - 1) return;
      const c = (k / 2) % 2 ? CYAN : ROSE, q = {...o, p: mad(o.p, o.f, 4)};
      inner.tint(DARK); hoop(inner, o, WIDE, 0.8, 0.6, 0);
      const ring1 = WIDE.map(([x, y]) => [x * 0.965, y * 0.94 + 0.03]);
      lit.col = c.map((v) => v * 3.4); hoop(lit, q, ring1, 0.14, 0.08, 0);
      for (const v of WIDE) lamps.push([P(q, v[0] * 0.86, v[1] * 0.82), c.map((w) => w * 14)]);
    });
    bake(inner, lamps, 14);
    const box = WIDE.map(([x, y]) => [x * 1.5, y * 1.9]);
    out.tint(HULL); sweep(out, box, [list[0], mid], -1, 40);
    out.tint(DARK); sweep(out, box.map(([x, y]) => [x * 0.99, y * 0.99]), [list[0], {...list[0], p: mad(list[0].p, list[0].f, 0.4)}], 1, 40);
    out.tint(HULL); box.forEach((v, j) => { const w = box[(j + 1) % 8]; out.quad(P(list[0], ...v), P(list[0], ...w), P(list[0], ...WIDE[(j + 1) % 8]), P(list[0], ...WIDE[j])); });
    out.tint(PALE); for (const k of [0, Math.floor(list.length / 2)]) hoop(out, list[k], box, 1.6, 1.2, 0.2);
    lit.col = CYAN.map((v) => v * 3); hoop(lit, {...list[0], p: mad(list[0].p, list[0].f, -0.85)}, box, 0.08, 0.3, 0.1);
    add(inner, basic(), 'track:sleeve', group, {noCast: true}); add(lit, basic(), 'track:sleeve-lamps', group, {noCast: true}); add(out, solid(), 'track:sleeve-hull', group);
    // The curtain: seen from both worlds.
    const p = [], uv = [], ix = [];
    WIDE.forEach(([x, y]) => { p.push(...P(mid, x, y)); uv.push(x, y); });
    for (let i = 1; i < 7; i++) ix.push(0, i, i + 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
    const m = new THREE.Mesh(geo, curtain());
    m.name = 'track:curtain'; m.userData = {keep: true, noCast: true, ring: true};
    group.add(m);
    gates.push({p: mid.p, f: mid.f, half: 9.3, up: 5.4, down: 4.2});
    // Its frame on the city's side.
    const frame = new Soup(), fl = new Soup(), G = {...mid, p: mad(mid.p, mid.f, 0.7)}, big = WIDE.map(([x, y]) => [x * 1.1, y * 1.14]);
    frame.tint(DARK); hoop(frame, G, big, 1.5, 1.6, 0.4); frame.tint(HULL); hoop(frame, {...mid, p: mad(mid.p, mid.f, 2.2)}, big.map(([x, y]) => [x * 1.06, y * 1.06]), 0.7, 1.2, 0.4);
    fl.col = CYAN.map((v) => v * 3); hoop(fl, {...mid, p: mad(mid.p, mid.f, 1.5)}, WIDE, 0.1, 0.1, 0.02); fl.col = ROSE.map((v) => v * 3.4); hoop(fl, {...mid, p: mad(mid.p, mid.f, 2.6)}, big, 0.08, 0.14, 0.1);
    add(frame, solid(), 'track:gate', root, {noCast: true}); add(fl, basic(), 'track:gate-lamps', root, {noCast: true});
  }

  // ---- in space: the beams of both ways, one mesh
  { const s = new Soup(); beam(s, poses(mouthGo, gateIn, 8)); beam(s, poses(gateOut, mouthBack, 8)); add(s, solid(), 'track:beam', group, {noCast: true}); }

  // ---- inside: the beam round the city, lamps along it, what holds it
  const M = 12, S = (gateOut - gateIn) / M, chunks = [];
  for (let k = 0; k < M; k++) {
    const s = new Soup(), lit = new Soup(), a = gateIn + S * k, b = a + S, box = new THREE.Vector3();
    beam(s, poses(a, b, 5));
    for (let q = a + 6; q < b; q += 12) {
      const o = line.pose(q), near = line.stops.some((w) => Math.abs(q - w.s) < 24);
      s.tint(DARK).box(P(o, 0, -1.66), o.r, o.u, back(o), 0.74, 0.92, 0.22);
      if (!near) for (const e of [-1, 1]) { lit.col = (e < 0 ? ROSE : CYAN).map((v) => v * 2.4); lit.box(P(o, e * 0.64, -1.82, 5), o.r, o.u, back(o), 0.03, 0.05, 2.4); }
    }
    for (let q = a + 24; q < b; q += 48) {
      const o = line.pose(q), {h, x} = ring.where(o.p), U = ring.up(o.p), X = [1, 0, 0], Z = cross(X, U);
      if (line.stops.some((w) => Math.abs(q - w.s) < 40)) continue;
      if (h > 58) {
        // Two rods down from the ceiling to a saddle, a lamp that looks at the streets.
        const top = D.floor - D.ceiling - h, w = P(o, 0, -2.45);
        s.tint(DARK).box(mad(w, U, -0.3), X, U, Z, 2.6, 0.45, 0.9);
        for (const e of [-1, 1]) {
          s.tint(STEEL).bar(mad(w, X, e * 2.5, U, -0.2), mad(w, X, e * 2.5, U, 7.4), 0.2, 0.3, Z);
          s.tint(STEEL).bar(mad(w, X, e * 2.5, U, 7.2), mad(w, X, e * 11, U, top + 4), 0.2, 0.2, Z);
          s.tint(DARK).tube(mad(w, X, e * 2.5, U, 7.2), mad(w, X, -e * 4, U, top + 4), 0.07, 5);
          lit.col = [3.6, 0.5, 0.3]; lit.box(mad(w, X, e * 2.75, U, 7.4), X, U, Z, 0.12, 0.12, 0.12);
        }
        s.tint(HULL).box(mad(w, U, 7.5), X, U, Z, 2.9, 0.4, 0.55);
        lit.col = WARM.map((v) => v * 4); lit.box(mad(w, U, -0.85), X, U, Z, 1.6, 0.05, 0.4);
      } else if (h > 9) {
        // By the ramp: a pylon out of the street.
        const w = P(o, 0, -2.45), H = h - 2.4;
        s.tint(HULL).box(mad(w, U, -H / 2), X, U, Z, 0.95, H / 2, 1.5); s.tint(DARK).box(mad(w, U, -0.5), X, U, Z, 1.7, 0.6, 1.9);
        for (let y = 5; y < H - 2; y += 9) for (const e of [-1, 1]) { lit.col = (y % 2 ? ROSE : WARM).map((v) => v * 2.6); lit.box(mad(w, U, -y, X, e * 0.97), X, U, Z, 0.03, 0.9, 0.12); }
      }
      void x; void box;
    }
    const at = ring.where(line.pose((a + b) / 2).p).a;
    for (const [q, mat, n] of [[s, solid(), 'in'], [lit, basic(), 'in-lamps']]) { const m = add(q, mat, `track:${n}:${k}`, root, {noCast: true}); if (m) chunks.push({m, at, half: Math.abs(S / ring.R / Math.PI * 90)}); }
  }
  const time = curtain().uniforms.uT;
  return {gates, chunks, gateIn, gateOut, sleeve, update(t) { time.value = t % 1000; }};
}
