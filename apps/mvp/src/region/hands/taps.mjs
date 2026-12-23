// The water taps (`tap` spots): a swallow from the hand, a vessel filled
// under the nozzle with a real stream, and a dry tap that coughs. The stream
// falls as things fall on the moon: slowly, so it hangs in long drops.
import * as THREE from 'three';
import {placeMove, keysMove, K} from './moves.mjs';
import {POSES, V, PALM_Y} from './rig.mjs';
import {VOICES, kit} from '../../audio/voices.mjs';
import {ramp} from '../../audio/engine.mjs';
import {add, dist, qrot, qmul, qYawPitch, clamp} from '../../game/math.mjs';

VOICES.hand_stream ??= {bus: 'sfx', spatial: true, make(E, g) {
  const k = kit(E), a = k.filt('bandpass', 1500, 1.1), b = k.filt('bandpass', 520, 2.2), ag = k.gain(0.5), bg = k.gain(0.7);
  k.chain(k.noise('white'), a, ag, g); k.chain(k.noise('pink'), b, bg, g);
  const w = k.lfo(9.5, 0.22, bg.gain), w2 = k.lfo(5.3, 0.16, ag.gain); void w; void w2;
  return {sources: k.sources, set(p, t, last) { const f = p.full ?? 0; ramp(b.frequency, 380 + 760 * f, t, 0.08, last, 'b'); ramp(a.frequency, 1300 + 900 * f, t, 0.1, last, 'a'); }};
}};

const G = 1.62, V0 = 0.55;
/** How long water falls `h` metres from the nozzle. */
const fallT = (h) => (-V0 + Math.sqrt(V0 * V0 + 2 * G * Math.max(0, h))) / G;

export function createTaps(ctx) {
  const {R, rig, g, store} = ctx;
  // ---- the stream: a thin rope of water, thinner as it speeds up
  const N = 14, M = 8, geo = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * M * 3), nor = new Float32Array((N + 1) * M * 3), idx = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = a + M, d = b + M; idx.push(a, c, b, b, c, d); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(idx);
  const mat = new THREE.MeshPhysicalMaterial({color: 0xd9f3ff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.62, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0x2c5a70, emissiveIntensity: 0.35, depthWrite: false});
  const rope = new THREE.Mesh(geo, mat);
  rope.name = 'things:stream'; rope.visible = false; rope.frustumCulled = false; rope.renderOrder = 3; rope.castShadow = false;
  R.view.scene.add(rope);
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0045, 8, 6), mat, 10);
  drops.name = 'things:drops'; drops.visible = false; drops.frustumCulled = false; drops.renderOrder = 3; drops.castShadow = false;
  R.view.scene.add(drops);
  const st = {tap: null, on: false, t0: 0, t1: 0, floor: 0, full: 0, clock: 0};
  const bits = []; // {t, h, v} single drops

  /** Every tap with what is behind its spot (gen-region: the box 0.34 deep, the nozzle 0.12 above). */
  const taps = R.spots('tap').map(({place, spot, sys}) => {
    const f = R.frameOf(place), a = (spot.yaw ?? 0) * Math.PI / 180, out = [-Math.sin(a), 0, -Math.cos(a)];
    const nozzle = f.toSys(add(spot.pos, [-out[0] * 0.285, 0.12, -out[2] * 0.285])), grate = f.toSys(add(spot.pos, [-out[0] * 0.285, -0.213, -out[2] * 0.285]));
    return {id: `${place}/${spot.id}`, place, spot, sys, f, out: f.dirToSys(out), up: f.dirToSys([0, 1, 0]), nozzle, grate, yaw: Math.atan2(out[0], out[2])};
  });
  const runs = (t) => R.st.person?.taps?.[t.place];

  function open(tap, on, floor = 0.333, wide = 1) {
    st.wide = wide;
    if (on === st.on && st.tap === tap) return;
    if (on) { st.tap = tap; st.on = true; st.t0 = st.clock; st.t1 = 1e9; R.sfx('hand_squeak', {gain: 0.18, at: tap.nozzle}); } else if (st.on) { st.on = false; st.t1 = st.clock; bits.push({t: st.clock + 0.12, tap: st.tap}, {t: st.clock + 0.42, tap: st.tap}); }
    st.floor = floor;
  }

  /** A swallow from the cupped hand. */
  function sip(tap) {
    const dry = runs(tap) === false;
    if (!dry && (R.st.person?.water ?? 0) > 99) { R.toast('Пить не хочется'); return true; }
    const L = !!ctx.held; // the right hand is busy: the left one
    const side = L ? -1 : 1;
    ctx.leanFor(add(tap.sys, [tap.up[0] * -0.25, tap.up[1] * -0.25, tap.up[2] * -0.25]), 1);
    const p = V(), cup = K([0, 0, 0], [-0.12 * side, 0.10, -0.99], [0.05 * side, -0.99, -0.10]), at = V(), off = V(0.004 * side, PALM_Y - 0.004, -0.085).applyQuaternion(cup.q);
    const under = {q: cup.q, w: () => at.copy(rig.toCam(add(tap.nozzle, tap.up.map((x) => x * -0.135)), p)).sub(off), pose: POSES.palm, k: 1};
    const lip = K([0.05 * side, -0.150, -0.060], [-0.72 * side, 0.28, -0.62], [0.1 * side, -0.9, -0.42]);
    let said = false;
    const keys = [{t: 0, rest: true}, {t: 0.26, ...under}, {t: 0.52, ...under}, {t: 0.70, ...lip, pose: POSES.palm, k: 0.7}, {t: 0.82, ...lip, pose: POSES.palm, k: 0.7}, {t: 1, rest: true}];
    const dryKeys = [{t: 0, rest: true}, {t: 0.24, ...under}, {t: 0.72, ...under}, {t: 1, rest: true}];
    return ctx.play(keysMove({
      clip: 'sip', s: dry ? 2.1 : 1.6, at: dry ? 0.40 : 0.74, [L ? 'L' : 'R']: dry ? dryKeys : keys,
      step: (t) => {
        if (!said && t > 0.16) { said = true; if (dry) R.sfx('hand_squeak', {gain: 0.3, at: tap.nozzle}); }
        if (!dry) { if (t > 0.20 && t < 0.50) open(tap, true, 0.120); else if (t >= 0.50) open(tap, false); }
      },
      run: () => {
        const r = ctx.send('person_sip', {place: tap.place, spot: tap.spot.id}, tap.sys);
        if (r.ok && !r.dry) R.sfx('hand_gulp', {gain: 0.5, k: Math.random()});
        if (r.dry) cough(tap, r.text);
      },
    }));
  }
  function cough(tap, text) {
    R.sfx('hand_cough', {gain: 0.6, at: tap.nozzle});
    bits.push({t: st.clock + 0.62, tap}, {t: st.clock + 1.05, tap});
    R.toast(text ?? 'Кран сухой', '', 3.5);
  }

  /** Fill the vessel in the hand: it stands under the nozzle while E is held. */
  function fill(tap) {
    const h = ctx.held, d = h.data;
    if ((d.ml ?? 0) >= d.ml_max) { R.toast('Полная'); return true; }
    const nx = R.tare?.neck(h.kind) ?? 0, turn = () => qmul(tap.f.q, qYawPitch(tap.yaw, 0)); // again and again: a ship turns
    const foot = (q) => (nx ? add(tap.grate, qrot(q, [1, 0, 0]).map((x) => -nx * x)) : tap.grate); // a canister's neck is not in its middle
    let clock = 0, over = false, dry = false;
    ctx.leanFor(tap.grate, 0.8);
    return ctx.play(placeMove(rig, {
      clip: 'fill', kind: h.kind, data: d, s: 1.0, share: 0.45, to: () => { const q = turn(); return {p: foot(q), q: new THREE.Quaternion(q[1], q[2], q[3], q[0])}; },
      loop: () => !over && g.keys.has('KeyE') && ctx.held === h,
      step: (p, dt) => {
        if (p < 0.44 || over) { if (over) open(tap, false); return; }
        if (!g.keys.has('KeyE')) { over = true; return; }
        open(tap, true, 0.333 - (h.group.userData.thing.size[1] ?? 0.2) * 0.7);
        clock += dt;
        if (clock < 0.12) return;
        clock = 0;
        const r = ctx.send('thing_fill', {place: tap.place, spot: tap.spot.id, thing: h.id}, tap.sys, {quiet: true});
        if (r.dry) { over = dry = true; open(tap, false); cough(tap, r.text); return; }
        if (!r.ok) { over = true; if (r.reason !== 'полная') R.toast(r.reason); return; }
        st.full = r.ml / r.max;
        if (r.full) { over = true; R.toast(`${d.name}: ${r.max} мл`, 'F — пить · G — убрать', 2.5); }
      },
      end: () => { open(tap, false); if (!dry) R.sfx('clink', {gain: 0.15}); },
    }));
  }

  ctx.addFocus((eye, out) => {
    for (const t of taps) {
      if (dist(t.sys, eye) > 2.6) continue;
      out.push({kind: 'tap', id: t.id, p: add(t.nozzle, t.up.map((x) => x * -0.14)), r: 0.20, reach: 2.4, slack: 0.45, lines: () => lines(t), press: (code) => press(t, code)});
    }
  });
  function lines(t) {
    const give = R.tare?.giveAt(t);
    if (give) return give.lines;
    const h = ctx.held, v = h?.data.ml_max ? h.data : null, dry = runs(t) === false;
    const cost = t.spot.price > 0 ? ` · ${String(t.spot.price).replace('.', ',')} кр` : '';
    if (v && v.ml < v.ml_max) return [`Кран: ${v.name.toLowerCase()} ${v.ml} из ${v.ml_max} мл`, `держать E — наполнить · E — глоток${cost}`];
    return [`Кран${dry ? '' : cost}`, 'E — глоток'];
  }
  function press(t, code) {
    if (code !== 'KeyE' || rig.cur) return code === 'KeyE';
    const give = R.tare?.giveAt(t);
    if (give) return give.run();
    const h = ctx.held;
    if (h?.data.ml_max && h.data.ml < h.data.ml_max) return R.hold('tap', 0.28, () => fill(t), {tap: () => sip(t)});
    return sip(t);
  }

  const m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  return {
    list: taps, sip, fill, st, open,
    step(dt) {
      st.clock += dt;
      if (st.on && !rig.cur) open(st.tap, false);
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i], a = st.clock - b.t; if (a > fallT(0.33) && !b.hit) { b.hit = true; R.sfx('hand_drop', {gain: 0.35, at: b.tap.grate}); } if (a > 1.2) bits.splice(i, 1); }
    },
    draw(eye) {
      const tap = st.tap, a = st.clock - st.t0, b = st.clock - st.t1;
      const live = tap && (st.on || b < fallT(st.floor) + 0.02);
      rope.visible = !!live;
      if (live) {
        // From where its tail is to where its head is, along the fall.
        const y0 = b > 0 ? V0 * b + G * b * b / 2 : 0, y1 = Math.min(st.floor, V0 * a + G * a * a / 2);
        X.set(...tap.f.dirToSys([1, 0, 0])); Y.set(...tap.up); Z.set(...tap.f.dirToSys([0, 0, 1]));
        for (let i = 0; i <= N; i++) {
          const y = y0 + (y1 - y0) * i / N, v = Math.sqrt(V0 * V0 + 2 * G * y), r = 0.0068 * (st.wide ?? 1) * Math.sqrt(V0 / v), w = st.clock * 13 - y * 60;
          for (let j = 0; j < M; j++) {
            const t = j / M * Math.PI * 2, rr = r * (1 + 0.20 * Math.sin(t * 2 + w) + 0.12 * Math.sin(w * 1.7 + i)), c = Math.cos(t), s = Math.sin(t), k = (i * M + j) * 3;
            pos[k] = X.x * c * rr + Z.x * s * rr - Y.x * y; pos[k + 1] = X.y * c * rr + Z.y * s * rr - Y.y * y; pos[k + 2] = X.z * c * rr + Z.z * s * rr - Y.z * y;
            nor[k] = X.x * c + Z.x * s; nor[k + 1] = X.y * c + Z.y * s; nor[k + 2] = X.z * c + Z.z * s;
          }
        }
        geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
        rope.position.set(tap.nozzle[0] - eye[0], tap.nozzle[1] - eye[1], tap.nozzle[2] - eye[2]);
      }
      // Splashes at its foot, single drops of a dry tap.
      let n = 0;
      const put = (tp, y, x = 0, z = 0, s = 1) => { if (n >= 10) return; const p = add(tp.nozzle, [tp.up[0] * -y, tp.up[1] * -y, tp.up[2] * -y]); m.makeScale(s, s * 1.25, s); m.setPosition(p[0] - eye[0] + x, p[1] - eye[1], p[2] - eye[2] + z); drops.setMatrixAt(n++, m); };
      for (const d of bits) { const t = st.clock - d.t; if (t > 0) { const y = G * t * t / 2 + 0.06 * t; if (y < 0.33) put(d.tap, y, 0, 0, 1.15); } }
      if (live && st.on && a > fallT(st.floor)) for (let i = 0; i < 5; i++) { const t = (st.clock * 2.1 + i * 0.37) % 1, q = i * 2.4 + Math.floor(st.clock * 2.1 + i * 0.37) * 1.7; put(tap, st.floor - (0.24 * t - 0.62 * t * t) * 0.5, Math.cos(q) * t * 0.05, Math.sin(q) * t * 0.05, 0.42 * (1 - t * 0.6)); }
      drops.count = n; drops.visible = n > 0; if (n) drops.instanceMatrix.needsUpdate = true;
    },
    voices(T, ear) { if (st.tap && st.on && st.clock - st.t0 > 0.1) T.hand_stream = {gain: 0.16, pos: ear.toEar(st.tap.nozzle), full: st.full}; },
  };
  void store; void qrot; void clamp;
}
