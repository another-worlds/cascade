// What the hands work on the way out of «Тишина», and what moves there: the
// grate with its screws, the pump and its clock on the wall, the lever
// of the old airlock, the convicts' air machine, the old fugitive's slate,
// the searchlight on the tower, the red lamps of the alarm, the suit in the
// stash. Everything shown here is read from region_state().prison.
import * as THREE from 'three';
import {Kit, PAT, lerp, clamp} from '../pieces.mjs';
import {glowing} from '../../models.mjs';
import {beamMaterial} from './guards.mjs';

const TAU = Math.PI * 2;
const L = -8, O = -13;

export function createWorks(R) {
  const {g, view} = R, D = R.data.prison, B = view.built.prison.look, T = B.T;
  const root = new THREE.Group(); root.name = 'prison-works'; root.userData.keep = true; root.userData.rooms = 'still';
  view.built.prison.group.add(root);
  const spot = (id) => g.places.prison.spots.find((s) => s.id === id);

  /** A thing with its own joint: built round `at`, lit as if it stood there. */
  function piece(name, at, light, draw, parent = root) {
    const k = new Kit(`prison:${name}`, T), o = at;
    if (light) k.in((x, y, z, a, b, c, out) => light(x + o[0], y + o[1], z + o[2], a, b, c, out), 'p'); else k.out('p');
    draw(k);
    const grp = new THREE.Group(); grp.position.set(...at); grp.userData.keep = true;
    k.build(grp); parent.add(grp);
    return grp;
  }
  const lightOf = (room) => B.rooms[room]?.light ?? null;
  const W = {};

  // ----- the grate: a frame in the wall, a leaf of bars, three screws and a hole of the fourth
  const wash = lightOf('wash');
  {
    const z0 = -39.55, z1 = -38.65, zm = (z0 + z1) / 2, x = -46;
    piece('grate_frame', [x, L, zm], wash, (k) => {
      k.set({c: T.trim, r: 0.55, m: 0.3});
      for (const s of [-1, 1]) k.box([-0.02, 0, s * 0.45], [0.05, 1.36, s * 0.53], {bevel: 0.012, faces: 'NSEWTB'});
      k.box([-0.02, 1.3, -0.53], [0.05, 1.38, 0.53], {bevel: 0.012, faces: 'NSEWTB'});
      k.set({c: 0xd9a63a, r: 0.6, p: PAT.hazard, q: 0}).box([0.05, 1.39, -0.53], [0.056, 1.45, 0.53], {faces: 'NSEWTB'});
    });
    const leaf = new THREE.Group(); leaf.position.set(x + 0.03, L, zm); root.add(leaf);
    const p = piece('grate_leaf', [0, 0, 0], (q, y, z, a, b, c, out) => wash(x + 0.03 + q, L + y, zm + z, a, b, c, out), (k) => {
      k.set({c: 0x55606a, r: 0.42, m: 0.55});
      for (const s of [-1, 1]) k.box([-0.02, 0.02, s * 0.44], [0.03, 1.28, s * 0.37], {bevel: 0.008, faces: 'NSEWTB'});
      for (const y of [0.02, 0.63, 1.21]) k.box([-0.02, y, -0.44], [0.03, y + 0.07, 0.44], {bevel: 0.008, faces: 'NSEWTB'});
      k.set({c: 0x6c7882, r: 0.38, m: 0.6});
      for (let i = 0; i < 7; i++) { const z = -0.32 + i * 0.1067; k.cyl([0.004, 0.06, z], [0.004, 1.24, z], 0.011, 0.011, 8); }
    }, leaf);
    void p;
    // The screws: their heads come out as they turn. The fourth is put in once somebody has tried the grate.
    W.screws = [[1.245, -0.405], [1.245, 0.405], [0.055, 0.405], [0.055, -0.405]].map(([y, z], i) => {
      const s = piece(`screw_${i}`, [0.035, y, z], (q, yy, zz, a, b, c, out) => wash(x + q, L + yy, zm + zz, a, b, c, out), (k) => {
        k.set({c: 0xcfd6db, r: 0.28, m: 0.8}).cyl([-0.05, 0, 0], [0, 0, 0], 0.011, 0.011, 10); k.cyl([0, 0, 0], [0.016, 0, 0], 0.03, 0.027, 14);
        k.set({c: 0x1a1d21, r: 0.7}).box([0.0162, -0.005, -0.022], [0.0172, 0.005, 0.022], {faces: 'NSEWTB'}); k.box([0.0162, -0.022, -0.005], [0.0172, 0.022, 0.005], {faces: 'NSEWTB'});
      }, leaf);
      return s;
    });
    piece('grate_hole', [0.03, 0.055, -0.405], (q, y, z, a, b, c, out) => { out[0] = out[1] = out[2] = 0.02; out[3] = 0.2; }, (k) => k.set({c: 0x0a0b0c, r: 0.9}).cyl([0, 0, 0], [0.002, 0, 0], 0.013, 0.013, 12), leaf);
    W.leaf = leaf;
  }

  // ----- the pump: its clock over the pipes, one turn a cycle; the orange part roars
  {
    const at = [-45.96, L + 1.72, -40.75], c = D.pump, cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const x = cv.getContext('2d', {willReadFrequently: true}), m = 256;
    x.fillStyle = '#e9ecec'; x.beginPath(); x.arc(m, m, 250, 0, TAU); x.fill();
    const a0 = -Math.PI / 2, a1 = a0 + TAU * c.loud_s / c.cycle_s;
    x.lineWidth = 64; x.strokeStyle = '#e8752a'; x.beginPath(); x.arc(m, m, 196, a0, a1); x.stroke();
    x.strokeStyle = '#cfd5d8'; x.beginPath(); x.arc(m, m, 196, a1, a0 + TAU); x.stroke();
    x.fillStyle = '#1c2226'; x.strokeStyle = '#1c2226';
    for (let i = 0; i < 50; i++) { const a = a0 + TAU * i / 50, l = i % 5 ? 16 : 34; x.lineWidth = i % 5 ? 4 : 8; x.beginPath(); x.moveTo(m + Math.cos(a) * 236, m + Math.sin(a) * 236); x.lineTo(m + Math.cos(a) * (236 - l), m + Math.sin(a) * (236 - l)); x.stroke(); }
    x.font = '700 58px "Segoe UI", Arial, sans-serif'; x.textAlign = 'center'; x.fillText('НАСОС', m, m - 62); x.font = '600 40px "Segoe UI", Arial, sans-serif'; x.fillText('под нагрузкой', m, m + 118); x.fillStyle = '#c4551a'; x.fillRect(m - 60, m + 134, 120, 14);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    piece('dial', at, wash, (k) => { k.set({c: 0xb98a3a, r: 0.3, m: 0.75}).cyl([-0.04, 0, 0], [0.035, 0, 0], 0.235, 0.235, 32, {caps: ''}); k.cyl([0.035, 0, 0], [0.045, 0, 0], 0.235, 0.215, 32, {caps: ''}); k.set({c: 0x3a4148, r: 0.5, m: 0.5}).cyl([-0.02, -0.23, 0], [-0.02, -0.62, 0], 0.03, 0.03, 10); });
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.218, 40).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({map: tex, roughness: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.42}));
    face.position.set(at[0] + 0.034, at[1], at[2]); face.userData.keep = true; root.add(face);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.2, 0.013).translate(0, 0.07, 0), new THREE.MeshBasicMaterial({color: 0x14181b}));
    needle.position.set(at[0] + 0.042, at[1], at[2]); needle.userData.keep = true; root.add(needle);
    W.needle = needle;
    // A lamp on the pump's hood: amber while it roars.
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 10, 0, TAU, 0, Math.PI / 2), glowing(1, 0.55, 0.12)); lamp.position.set(-43.2, L + 1.9, -41.9); lamp.userData.keep = true; root.add(lamp);
    const l = new THREE.PointLight(0xff9a3c, 0, 7, 2); l.position.set(-43.2, L + 2.25, -41.6); root.add(l);
    W.pumpLamp = lamp; W.pumpLight = l;
  }

  // ----- the lever of the old airlock
  {
    const s = spot('old_lever'), light = lightOf('old_lock');
    piece('lever_base', s.pos, light, (k) => {
      k.set({c: 0x3a4148, r: 0.5, m: 0.4}).box([-0.05, -0.3, -0.16], [0, 0.3, 0.16], {bevel: 0.015, faces: 'NSEWTB'});
      k.set({c: 0xc9a227, r: 0.5}).box([-0.055, -0.28, -0.14], [-0.05, 0.28, -0.09], {faces: 'NSEWTB'});
      k.set({c: 0x1b1f24, r: 0.6}).box([-0.056, -0.26, -0.03], [-0.05, 0.26, 0.03], {faces: 'NSEWTB'});
      k.word('СБРОС', {pos: [-0.056, 0.36, 0], facing: 'W', h: 0.11, color: '#ffd9a0', glow: 0.7});
    });
    W.lever = piece('lever_arm', [s.pos[0] - 0.05, s.pos[1], s.pos[2]], light, (k) => {
      k.set({c: 0x8b959d, r: 0.35, m: 0.7}).cyl([0, 0, 0], [-0.36, 0, 0], 0.016, 0.014, 10);
      k.set({c: 0xd8472b, r: 0.4}).cyl([-0.36, 0, -0.09], [-0.36, 0, 0.09], 0.024, 0.024, 12);
    });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.16), glowing(1, 0.3, 0.12)); lamp.position.set(s.pos[0] - 0.06, s.pos[1] + 0.52, s.pos[2]); lamp.userData.keep = true; root.add(lamp);
    W.leverLamp = lamp;
  }

  // ----- the air machine at the end of the gallery: a fan behind a guard, a crank, a strip of lamps
  {
    const s = spot('prison_airbox'), light = lightOf('gallery'), x = s.pos[0];
    piece('air_front', s.pos, light, (k) => {
      k.set({c: T.trim, r: 0.5, m: 0.3}).cyl([-0.02, 0.24, -0.72], [-0.1, 0.24, -0.72], 0.44, 0.44, 32, {caps: ''});
      k.set({c: 0x8b959d, r: 0.35, m: 0.6});
      for (let i = 0; i < 4; i++) { const r = 0.1 + i * 0.1; for (let j = 0; j < 24; j++) { const a = j / 24 * TAU, b = (j + 1) / 24 * TAU; k.cyl([-0.1, 0.24 + Math.sin(a) * r, -0.72 + Math.cos(a) * r], [-0.1, 0.24 + Math.sin(b) * r, -0.72 + Math.cos(b) * r], 0.006, 0.006, 5, {caps: ''}); } }
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI; k.cyl([-0.104, 0.24 + Math.sin(a) * 0.43, -0.72 + Math.cos(a) * 0.43], [-0.104, 0.24 - Math.sin(a) * 0.43, -0.72 - Math.cos(a) * 0.43], 0.006, 0.006, 5, {caps: ''}); }
      k.set({c: T.shell, r: 0.5, m: 0.2}).box([-0.09, -0.36, -0.2], [0.02, 0.46, 0.62], {bevel: 0.02, faces: 'NSEWTB'});
      k.set({c: 0x15191d, r: 0.5}).box([-0.1, 0.2, -0.12], [-0.09, 0.38, 0.54], {faces: 'NSEWTB'});
      k.word('ВОЗДУХ', {pos: [-0.092, 0.54, 0.21], facing: 'W', h: 0.13, color: '#eef3f5', glow: 0.8});
    });
    const fan = piece('air_fan', [x - 0.03, s.pos[1] + 0.24, s.pos[2] - 0.72], light, (k) => {
      k.set({c: 0x5f6a73, r: 0.4, m: 0.5}).cyl([0, 0, 0], [-0.05, 0, 0], 0.07, 0.06, 14);
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, c = Math.cos(a), e = Math.sin(a), q = 0.42; k.quad([[-0.01, c * 0.05 - e * 0.05, e * 0.05 + c * 0.05], [-0.03, c * q - e * 0.13, e * q + c * 0.13], [-0.05, c * q + e * 0.11, e * q - c * 0.11], [-0.04, c * 0.05 + e * 0.05, e * 0.05 - c * 0.05]], [-1, 0, 0], null, {kind: 'two'}); }
    });
    W.fan = fan;
    W.crank = piece('air_crank', [x - 0.1, s.pos[1] - 0.12, s.pos[2] + 0.21], light, (k) => {
      k.set({c: 0x8b959d, r: 0.35, m: 0.7}).cyl([0, 0, 0], [-0.05, 0, 0], 0.03, 0.03, 12); k.box([-0.06, -0.014, -0.014], [-0.045, 0.2, 0.014], {faces: 'NSEWTB'});
      k.set({c: 0xd8472b, r: 0.4}).cyl([-0.06, 0.18, 0], [-0.16, 0.18, 0], 0.022, 0.022, 12);
    });
    W.airLamps = Array.from({length: 6}, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.06, 0.07), glowing(0.1, 0.12, 0.12)); m.position.set(x - 0.104, s.pos[1] + 0.29, s.pos[2] - 0.06 + i * 0.106); m.userData.keep = true; root.add(m); return m; });
  }

  // ----- the searchlight: its head, the beam and the circle on the ground
  {
    const at = D.light.from, r = D.light.r;
    W.head = piece('head', at, null, (k) => {
      k.set({c: 0x3b444c, r: 0.45, m: 0.4}).cyl([0, 0, 0.35], [0, 0, -0.42], 0.34, 0.44, 24); k.set({c: 0xb7c1c9, r: 0.4, m: 0.3}).cyl([0, 0, -0.42], [0, 0, -0.5], 0.47, 0.47, 24, {caps: 'a'});
      k.set({c: 0xfff6e2, g: 3.8}).cyl([0, 0, -0.44], [0, 0, -0.45], 0.42, 0.42, 24);
    });
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 40, 1, true).translate(0, -0.5, 0).rotateX(Math.PI / 2), beamMaterial(1, 0xf2f6ff, 0.1));
    beam.position.set(...at); beam.renderOrder = 3; beam.userData.noCast = true; beam.userData.keep = true; root.add(beam);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 1.12, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: {uC: {value: new THREE.Color(0.17, 0.17, 0.16)}},
      vertexShader: `varying vec2 vP;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
#include <logdepthbuf_vertex>
}`,
      fragmentShader: `varying vec2 vP; uniform vec3 uC;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
#include <logdepthbuf_fragment>
  float d = length(vP) / ${r.toFixed(2)}, a = (1.0 - smoothstep(0.80, 1.06, d)) * (0.8 + 0.2 * smoothstep(0.5, 0.86, d));
  gl_FragColor = vec4(uC * a, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    }));
    disc.renderOrder = 2; disc.userData.noCast = true; disc.userData.keep = true; root.add(disc);
    W.beam = beam; W.disc = disc;
  }

  // ----- the red lamps of the alarm
  W.alarm = [[30.6, 3.3, -24, 'hall'], [16, 5.6, -19.7, null], [-9.2, 4.6, 40, null], [26, 3.5, -13.4, null], [-19.5, L + 2.75, -36.72, 'corridor'], [4.6, L + 3.1, -34.1, 'intake'], [8, O + 4.3, 22.1, 'haulage'], [26.4, -0.95, -3.9, 'office']].map(([x, y, z], i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), glowing(0.12, 0.01, 0.01)); m.position.set(x, y, z); m.userData.keep = true; root.add(m);
    const l = new THREE.PointLight(0xff2a18, 0, 16, 2); l.position.set(x, y - 0.2, z + (i === 4 ? -0.3 : 0.3)); root.add(l);
    return {m, l};
  });

  // ----- the slate of the old fugitive
  {
    const s = spot('old_fugitive'), light = lightOf('old_dead_end');
    piece('slate', [s.pos[0] - 0.62, O + 0.42, s.pos[2] - 0.86], light, (k) => {
      k.set({c: 0x2b2f33, r: 0.5, m: 0.2}).slab([0, 0, 0], [0.34, 0.025, 0.24], {yaw: 0.35, pitch: 0.05});
      k.set({c: 0x9ff0e0, g: 0.55}).slab([0, 0.0135, 0], [0.3, 0.002, 0.2], {yaw: 0.35, pitch: 0.05});
    });
  }
  // ----- the suit in the stash
  const sb = view.built.stash;
  if (sb) {
    const s = g.places.stash.spots.find((q) => q.id === D.stash.suit), light = sb.look?.rooms?.stash_room?.light ?? null, p = [s.pos[0], 0, s.pos[2]];
    const sroot = new THREE.Group(); sroot.name = 'stash-works'; sroot.userData.keep = true; sb.group.add(sroot);
    piece('suit_rack', p, light, (k) => {
      k.set({c: T.trim, r: 0.5, m: 0.35}).box([-0.42, 0, -0.46], [0, 0.08, 0.46], {bevel: 0.015}); for (const e of [-1, 1]) k.box([-0.06, 0.08, e * 0.46], [0, 2.15, e * 0.4], {bevel: 0.01}); k.box([-0.42, 2.08, -0.46], [0, 2.16, 0.46], {bevel: 0.015, faces: 'NSEWTB'});
      k.set({c: 0xfff2dc, g: 2.4}).box([-0.38, 2.066, -0.3], [-0.3, 2.08, 0.3], {faces: 'NSEWTB'});
      k.word('СКАФАНДР', {pos: [-0.425, 2.12, 0], facing: 'W', h: 0.1, color: '#ffffff', glow: 1});
    }, sroot);
    W.suit = piece('suit', p, light, (k) => {
      const X = -0.24;
      k.set({c: 0xd6dbde, r: 0.5, m: 0.05});
      k.box([X - 0.15, 0.98, -0.23], [X + 0.14, 1.5, 0.23], {bevel: 0.06, faces: 'NSEWTB'}); k.box([X - 0.14, 0.82, -0.2], [X + 0.13, 1.0, 0.2], {bevel: 0.04, faces: 'NSEWTB'});
      for (const e of [-1, 1]) { k.tube([[X, 1.42, e * 0.27], [X - 0.02, 1.12, e * 0.33], [X - 0.06, 0.82, e * 0.31]], 0.066, 12); k.tube([[X, 0.86, e * 0.11], [X, 0.48, e * 0.13], [X, 0.14, e * 0.13]], 0.082, 12); k.box([X - 0.2, 0.08, e * 0.13 - 0.07], [X + 0.1, 0.2, e * 0.13 + 0.07], {bevel: 0.03, faces: 'NSEWTB'}); }
      k.set({c: 0xd2602a, r: 0.5}).box([X - 0.156, 1.2, -0.232], [X + 0.144, 1.27, 0.232], {bevel: 0.01, faces: 'NSEWTB'});
      k.set({c: 0xd6dbde, r: 0.35}).ball([X, 1.68, 0], 0.17, 20, 14); k.set({c: 0x1c2f3a, r: 0.08, m: 0.8}).ball([X - 0.035, 1.685, 0], 0.152, 20, 12, {t0: 0.8, t1: 2.1});
      k.set({c: 0x8b959d, r: 0.4, m: 0.4}).cyl([X, 1.49, 0], [X, 1.54, 0], 0.13, 0.14, 20); k.set({c: 0x3a4148, r: 0.5, m: 0.3}).box([X + 0.14, 0.98, -0.18], [X + 0.27, 1.46, 0.18], {bevel: 0.03, faces: 'NSEWTB'});
    }, sroot);
    W.stash = sroot;
  }

  // ----- what moves
  const path = D.light.path, segs = path.map((a, i) => { const b = path[(i + 1) % path.length]; return [a, b, Math.hypot(b[0] - a[0], b[1] - a[1])]; }), total = segs.reduce((s, q) => s + q[2], 0);
  /** The searchlight's circle at the core's time (region/prison/guards.rs, `light`). */
  function lightAt(t) {
    let s = ((t % D.light.cycle_s) + D.light.cycle_s) % D.light.cycle_s / D.light.cycle_s * total;
    for (const [a, b, l] of segs) { if (s <= l) return [lerp(a[0], b[0], s / l), lerp(a[1], b[1], s / l)]; s -= l; }
    return path[0];
  }
  const dir = new THREE.Vector3(), fwd = new THREE.Vector3(0, 0, -1), st = {k: 0, lever: 0, mend: 0, crank: 0, fan: 0, off: 0};
  W.coreT = () => R.st.t + (g.t - R.stT);
  W.lightAt = lightAt;
  W.beamAt = () => lightAt(W.coreT());
  /** Where a hand holds what it works on, place-local: the screw, the lever's bar, the crank's knob. */
  W.handAt = (what) => {
    if (what === 'screw') { const l = W.leaf.position, k = W.screws.find((q) => q.visible)?.position; return k ? [l.x + k.x + 0.02, l.y + k.y, l.z + k.z] : [l.x + 0.05, l.y + 0.65, l.z + 0.3]; }
    if (what === 'lever') { const p = W.lever.position, a = W.lever.rotation.z; return [p.x - 0.36 * Math.cos(a), p.y - 0.36 * Math.sin(a), p.z]; }
    const p = W.crank.position, a = W.crank.rotation.x;
    return [p.x - 0.11, p.y + 0.18 * Math.cos(a), p.z + 0.18 * Math.sin(a)];
  };
  W.step = (dt, near) => {
    root.visible = near;
    if (!near) return;
    const S = R.st.prison, t = W.coreT(), c = D.pump, u = ((t % c.cycle_s) + c.cycle_s) % c.cycle_s, loud = u < c.loud_s, slow = Math.min(1, dt * 8);
    // The pump and its clock.
    W.needle.rotation.x = -u / c.cycle_s * TAU + (loud ? Math.sin(t * 47) * 0.012 : 0);
    const on = loud ? 0.75 + 0.25 * Math.sin(t * 9) : 0;
    W.pumpLamp.material.color.setRGB(0.18 + 1.4 * on, 0.09 + 0.7 * on, 0.02 + 0.12 * on);
    W.pumpLight.intensity = on * 5;
    // The grate and its screws.
    W.screws.forEach((o, i) => {
      const k = S.screws?.[i];
      if (k === undefined) { o.visible = false; return; }
      o.v = (o.v ?? k) + (k - (o.v ?? k)) * slow;
      o.position.x = 0.035 + 0.05 * Math.min(1, o.v); o.rotation.x = o.v * 5 * TAU; o.visible = o.v < 0.985;
    });
    st.off += ((S.grate?.open ? 1 : (S.grate?.k ?? 0) * 0.35) - st.off) * Math.min(1, dt * 5);
    const e = st.off * st.off * (3 - 2 * st.off);
    W.leaf.position.set(-45.97 + 0.34 * e, L, -39.1 + 1.02 * e); W.leaf.rotation.set(0, 0.0, -0.16 * e);
    // The lever, the air machine.
    st.lever += ((S.lever?.k ?? 0) - st.lever) * slow;
    W.lever.rotation.z = lerp(-0.95, 0.95, st.lever);
    W.leverLamp.material.color.setRGB(...(S.lever?.open ? [0.2, 1.5, 0.6] : [1.6, 0.28, 0.1]));
    const run = !!S.mend?.runs, m = S.mend?.k ?? 0;
    if (!run && m !== st.mend) st.crank += (m - st.mend) * TAU * 12;
    st.mend = m; W.crank.rotation.x += ((-st.crank) - W.crank.rotation.x) * slow;
    st.fan += ((run ? 22 : 0) - st.fan) * Math.min(1, dt * 1.2); W.fan.rotation.x += st.fan * dt;
    const lit = run ? Math.ceil(6 * (S.mend.left_s ?? 0) / D.mend.every_s) : Math.round(m * 6);
    W.airLamps.forEach((o, i) => o.material.color.setRGB(...(i < lit ? (run ? [0.2, 1.4, 0.6] : [1.6, 0.8, 0.15]) : !run && Math.sin(t * 5) > 0 && i === lit ? [1.2, 0.2, 0.1] : [0.05, 0.06, 0.06])));
    // The searchlight.
    const p = lightAt(t), a = D.light.from;
    dir.set(p[0] - a[0], -a[1], p[1] - a[2]); const len = dir.length(); dir.divideScalar(len);
    W.head.quaternion.setFromUnitVectors(fwd, dir); W.beam.quaternion.copy(W.head.quaternion);
    W.beam.scale.set(D.light.r * 0.92, D.light.r * 0.92, len);
    W.disc.position.set(p[0], 0.045, p[1]);
    const hot = (S.light ?? 0) > 0.02;
    W.disc.material.uniforms.uC.value.setRGB(hot ? 0.36 : 0.17, hot ? 0.13 : 0.17, hot ? 0.09 : 0.16);
    // The alarm.
    const al = S.alarm ? Math.max(0, Math.sin(t * 5.2)) : 0;
    for (const q of W.alarm) { q.m.material.color.setRGB(0.12 + 2.2 * al, 0.01 + 0.1 * al, 0.01 + 0.06 * al); q.l.intensity = 14 * al; }
  };
  W.stashStep = (near) => { if (W.stash) { W.stash.visible = near; W.suit.visible = (R.st.person?.air_max_s ?? 0) < 1200; } };

  // ----- the grate shut stops the body
  const shut = {type: 'box', min: [-46.08, L, -39.55], max: [-45.97, L + 1.3, -38.65], id: 'prison_grate'}, aside = {type: 'box', min: [-45.9, L, -38.55], max: [-45.55, L + 1.28, -37.65], id: 'prison_grate_off'};
  const one = [shut], two = [aside], none = [];
  R.ground.addColliders((x0, z0, x1, z1, frame) => {
    if (frame.id !== 'prison' || x1 < -47 || x0 > -44 || z1 < -41 || z0 > -36) return none;
    return R.st.prison?.grate?.open ? two : one;
  });
  void clamp;
  return W;
}
