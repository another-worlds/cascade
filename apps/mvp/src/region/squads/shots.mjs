// Shots as they are seen and heard: the core flies every bullet and says what
// it met (squads/fire.rs); here a bullet is a streak of light, a hit on the
// ground throws dust, on metal sparks, on stone chips, and every gun has its
// own voice that grows dull with distance.
import * as THREE from 'three';
import {add, sub, dot, len, mad, norm, scale, dist, clamp} from '../../game/math.mjs';
import {SHOTS, out, env, tone, burst, metal} from '../../audio/shots.mjs';

const N = 96;
const EV = {flash: 1, dust: 2, spark: 3, body: 4, blast: 5, wreck: 6, stone: 7};
const GUN = {carbine: 0, rocket: 1, light: 2, heavy: 3, shotgun: 4, smg: 5, rifle: 6};
/** The hands' weapons by their code: the voice (arms/sounds.mjs), where it is full and where it ends, the size of the flash, of the hit, of the streak [length, thickness]. */
const HAND = {0: ['sqRifle', 11, 620, 0.8, 1, 0.45, 1, 1], 4: ['sqShotgun', 15, 640, 0.95, 1.7, 0.3, 0.4, 0.8], 5: ['sqSmg', 9, 480, 0.62, 0.8, 0.3, 0.6, 0.72], 6: ['sqMarksman', 20, 1000, 1, 1.9, 0.7, 2.3, 1.5]};
/** The light of a shot by side: ours cold, theirs hot. */
const GLOW = [new THREE.Color(0.55, 1.5, 1.9), new THREE.Color(2.4, 0.95, 0.28)];
const HEAVY = [new THREE.Color(1.5, 1.9, 1.25), new THREE.Color(2.7, 1.25, 0.32)];

/** A far shot is a dull knock: `o.far` 0 … 1 closes the filter. */
function open(E, t, o) {
  const d = out(E, t, {...o, wet: 0.10 + 0.35 * (o.far ?? 0)});
  const f = E.filt('lowpass', 700 + 11000 * Math.pow(1 - (o.far ?? 0), 2.2), 0.5);
  f.connect(d);
  return f;
}
Object.assign(SHOTS, {
  /** A rifle of the groups. */
  sqRifle(E, t, o) {
    const d = open(E, t, o), k = 0.94 + Math.random() * 0.12;
    burst(E, d, t, 'white', 'bandpass', 3400 * k, 1200, 0.9, 0.09, 0.42, 0.0006);
    tone(E, d, t, 'triangle', 520 * k, 95, 0.13, 0.30, 0.001);
    burst(E, d, t + 0.015, 'pink', 'lowpass', 900, 220, 0.7, 0.28, 0.16, 0.004);
  },
  /** The light gun of a buggy: a dry rattle. */
  sqLight(E, t, o) {
    const d = open(E, t, o), k = 0.95 + Math.random() * 0.1;
    burst(E, d, t, 'white', 'bandpass', 2300 * k, 700, 0.8, 0.10, 0.55, 0.0006);
    tone(E, d, t, 'square', 210 * k, 62, 0.10, 0.20, 0.001);
    tone(E, d, t, 'sine', 120, 48, 0.16, 0.38, 0.001);
  },
  /** The gun of the armoured car: a short heavy knock with a tail. */
  sqHeavy(E, t, o) {
    const d = open(E, t, o), k = 0.96 + Math.random() * 0.08;
    burst(E, d, t, 'white', 'bandpass', 1700 * k, 420, 0.8, 0.12, 0.62, 0.0006);
    tone(E, d, t, 'sine', 150 * k, 42, 0.24, 0.85, 0.001);
    tone(E, d, t, 'sawtooth', 96, 40, 0.10, 0.18, 0.001);
    burst(E, d, t + 0.02, 'brown', 'lowpass', 620, 110, 0.8, 0.45, 0.42, 0.006);
    if (o.own) metal(E, d, t + 0.055, 760, 0.11, 0.07, [1, 1.83, 2.9]);
  },
  /** A rocket leaves: a thump and a hiss. */
  sqRocket(E, t, o) {
    const d = open(E, t, o);
    tone(E, d, t, 'sine', 110, 40, 0.3, 0.7, 0.002);
    burst(E, d, t, 'white', 'bandpass', 900, 2600, 0.7, 0.9, 0.35, 0.01);
  },
  /** A rocket bursts. */
  sqBlast(E, t, o) {
    const d = open(E, t, o);
    burst(E, d, t, 'white', 'highpass', 900, 260, 0.7, 0.35, 0.5, 0.001);
    burst(E, d, t, 'brown', 'lowpass', 760, 60, 0.7, 1.7, 1.0, 0.004);
    tone(E, d, t, 'sine', 82, 26, 1.2, 0.9, 0.003);
    for (let i = 0; i < 5; i++) burst(E, d, t + 0.35 + i * 0.13 + Math.random() * 0.1, 'pink', 'bandpass', 1500 + Math.random() * 900, 800, 3, 0.05, 0.09);
  },
  /** A bullet on armour: a ring that slides away. */
  sqClang(E, t, o) {
    const d = open(E, t, o), f = 900 + Math.random() * 900;
    burst(E, d, t, 'white', 'highpass', 3000, 1600, 0.8, 0.05, 0.30, 0.0005);
    metal(E, d, t, f, 0.28, 0.13, [1, 1.62, 2.71]);
    if (Math.random() < 0.4) tone(E, d, t + 0.02, 'sine', f * 1.9, f * 0.7, 0.32, 0.05, 0.004);
  },
  /** A bullet in the ground or in a stone. */
  sqDirt(E, t, o) {
    const d = open(E, t, o);
    burst(E, d, t, 'brown', 'lowpass', 1100, 260, 0.8, 0.10, 0.55, 0.001);
    burst(E, d, t + 0.01, 'pink', 'bandpass', o.stone ? 3300 : 1900, 900, 1.4, 0.09, o.stone ? 0.24 : 0.12, 0.002);
  },
  /** A bullet that went past the helmet. */
  sqWhiz(E, t, o) {
    const d = out(E, t, o);
    const g = env(E, d, t, 0.5, 0.012, 0.13), s = E.ac.createBufferSource(), f = E.filt('bandpass', 3600, 6);
    s.buffer = E.N.white; f.frequency.exponentialRampToValueAtTime(1100, t + 0.14);
    s.connect(f); f.connect(g); s.start(t, Math.random()); s.stop(t + 0.2);
    burst(E, d, t, 'white', 'highpass', 5200, 5200, 0.7, 0.02, 0.16, 0.0005);
  },
  /** A hit on the vehicle one sits in: a knock in the plates, a heavy one with a boom. */
  sqHull(E, t, o) {
    const d = out(E, t, o), k = 0.9 + Math.random() * 0.2;
    if (o.big) {
      tone(E, d, t, 'sine', 98 * k, 34, 0.36, 0.95, 0.001);
      burst(E, d, t, 'brown', 'lowpass', 900, 120, 0.8, 0.42, 0.75, 0.002);
      metal(E, d, t + 0.008, 236 * k, 0.55, 0.15, [1, 1.47, 2.09, 2.56]);
      for (let i = 0; i < 4; i++) burst(E, d, t + 0.12 + i * 0.05 + Math.random() * 0.04, 'pink', 'bandpass', 2600 + Math.random() * 1500, 1500, 2, 0.03, 0.10);
    } else {
      burst(E, d, t, 'white', 'bandpass', 2100 * k, 900, 1.2, 0.03, 0.42, 0.0005);
      metal(E, d, t, 560 * k + Math.random() * 520, 0.17, 0.11, [1, 1.7, 2.6]);
      tone(E, d, t, 'sine', 190 * k, 90, 0.07, 0.3, 0.001);
    }
  },
  /** A wreck burns: something cracks in it. */
  sqCrack(E, t, o) {
    const d = open(E, t, o);
    for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) burst(E, d, t + Math.random() * 0.12, 'pink', 'bandpass', 900 + Math.random() * 2600, 700, 2.4, 0.02 + Math.random() * 0.03, 0.35 + Math.random() * 0.4, 0.0008);
    if (Math.random() < 0.35) burst(E, d, t, 'brown', 'lowpass', 420, 160, 0.7, 0.35, 0.35, 0.05);
  },
  /** The turret is locked by heat, and lets go again. */
  sqHot(E, t, o) {
    const d = out(E, t, o);
    if (o.on) { for (const k of [0, 0.13, 0.26]) tone(E, d, t + k, 'square', 660, 640, 0.07, 0.06, 0.004); burst(E, d, t, 'white', 'highpass', 3800, 2400, 0.7, 1.1, 0.10, 0.02); } else { tone(E, d, t, 'triangle', 520, 880, 0.14, 0.09, 0.006); }
  },
});

/** How loud a thing is at `d` metres: `ref` where it is full, nothing past `far`. */
const fall = (d, ref, far) => (d >= far ? 0 : Math.pow(ref / Math.max(ref, d), 1.05) * clamp((far - d) / (far * 0.3), 0, 1));

export function createShots(R) {
  const {g, view} = R;
  // ---- the streaks: a bright core with a soft coat round it, thin at the tail
  const geo = new THREE.CylinderGeometry(1, 0.12, 1, 7, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const mat = new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide});
  const im = new THREE.InstancedMesh(geo, mat, N * 2);
  im.name = 'squads-shots'; im.frustumCulled = false; im.count = 0; im.renderOrder = 6; im.userData.noCast = true;
  im.setColorAt(0, new THREE.Color(1, 1, 1));
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
  view.scene.add(im);
  // ---- the rockets' bodies
  const body = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.055, 0.5, 10).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x3b4047, roughness: 0.5, metalness: 0.3}), 8);
  body.name = 'squads-rockets'; body.frustumCulled = false; body.count = 0;
  view.scene.add(body);
  // ---- the light of a burst: one lamp for the pool
  const lamp = new THREE.PointLight(0xffb468, 0, 60, 1.8);
  lamp.name = 'squads-burst'; lamp.userData.air = {unseen: true}; view.scene.add(lamp);
  let lampAt = null, lampT = -9, lampK = 0;

  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, -1), D = new THREE.Vector3(), Sc = new THREE.Vector3(), C = new THREE.Color();
  const shots = []; // {id, gun, pos, dir, speed, side, player, flown}
  const side = new Map(); // id → was it still coming at the eyes?
  let last = -1, spent = [], jolt = 0, count = {flash: 0, hits: 0, whiz: 0};
  /** Far away a flash keeps a size on the glass. */
  const seenFrom = (d, s, k) => Math.max(s, d * k);
  /** A blast is felt: in the seat through the hull, on foot in the head. */
  function shock(at, k) {
    const eye = game(), d = dist(at, eye), f = k * clamp(1 - d / 46, 0, 1);
    if (f <= 0.02) return;
    const c = R.vehicles.riding?.car;
    if (c) {
      const q = c.q, w = scale(norm(sub(eye, at)), 2.6 * f), l = R.helpers.qunrot(q, w);
      R.vehicles.kick([l[0], 1.4 * f + l[1], l[2]]);
      R.sfx('sqHull', {gain: 0.35 + 0.6 * f, big: true});
    } else jolt = Math.max(jolt, f);
  }

  /** Not more than a dozen new sounds in a quarter of a second, the near ones first. */
  function sound(name, at, ref, far, gain, o = {}) {
    const d = dist(at, game()), k = fall(d, ref, far) * gain;
    if (k < 0.012) return;
    spent = spent.filter((t) => g.t - t < 0.25);
    if (spent.length > 11 && k < 0.35) return;
    spent.push(g.t);
    R.sfx(name, {...o, gain: Math.min(1, k), at, far: clamp(d / far, 0, 1)});
  }
  const game = () => R.game.eyeWorld();
  /** The rifle that fired jumps in its owner's hands. */
  function kick(at) {
    let best = null, bd = 1.7;
    for (const m of R.squads?.people.list ?? []) { const d = dist(m.pos, at) - 0.6; if (d < bd && m.pose !== 7) { bd = d; best = m; } }
    if (best) best.kick = 1;
  }
  const grain = (kind, p, v, n, spread, size, life, jitter = 0.05) => R.dust.emit({p, v, n, spread, size, life, kind, jitter});

  /** The turret whose muzzle is there. */
  function turretAt(p) {
    let best = null, bd = 5.5;
    for (const c of R.vehicles.cars) {
      if (!c?.m?.turret || c.d > 900) continue;
      const d = dist(c.pos, p);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  function event(kind, at, n, gun, hot, player) {
    const eye = game(), d = dist(at, eye);
    if (d > 1300) return;
    const up = R.geo.axes(...R.geo.xz(at))[1], heavy = gun === GUN.heavy, hand = HAND[gun] ?? HAND[0], big = heavy ? 1 : gun === GUN.light ? 0.7 : hand[5];
    if (kind === EV.flash) {
      count.flash++;
      if (gun === GUN.light || gun === GUN.heavy) {
        const c = turretAt(at), own = !!player;
        c?.m.turret.flash();
        if (own) R.sfx('sqHeavy', {gain: 0.62, own: true}); else sound(heavy ? 'sqHeavy' : 'sqLight', at, 16, 900, 0.95);
        if (!own && d > 40) grain('spark', at, scale(n, 3), 1, 0, seenFrom(d, 0.5 + 0.35 * big, 0.0042), 0.06, 0);
      } else if (gun === GUN.rocket) {
        sound('sqRocket', at, 14, 700, 0.9);
        grain('spark', at, scale(n, 2), 2, 0.5, 0.7, 0.09, 0);
        grain('smoke', mad(at, n, -1.6), scale(n, -5), 14, 1.6, 0.35, 0.9);
        grain('dust', mad(mad(at, n, -1.8), up, -0.9), add(scale(n, -3), scale(up, 1.2)), 10, 1.4, 0.3, 1.3);
      } else {
        sound(hand[0], at, hand[1], hand[2], hand[3]);
        grain('spark', mad(at, n, 0.06), scale(n, 2), 1, 0, seenFrom(d, 0.34, 0.0028) * hand[4], 0.055, 0);
        if (gun === GUN.shotgun) grain('smoke', mad(at, n, 0.3), scale(n, 3), 3, 0.7, 0.16, 0.5);
        kick(at);
        grain('spark', mad(at, n, 0.2), scale(n, 6), 1, 0.3, 0.16, 0.06, 0);
      }
    } else if (kind === EV.dust) {
      count.hits++;
      grain('dust', at, scale(n, 1.5 + 2.6 * big), Math.round(3 + 8 * big), 0.5 + 0.7 * big, 0.10 + 0.16 * big, 1.0 + 0.5 * big);
      if (d < 260) grain('spark', at, scale(n, 2), heavy ? 2 : 1, 1.4, 0.03, 0.25);
      sound('sqDirt', at, 5, 190, 0.35 + 0.35 * big);
    } else if (kind === EV.stone) {
      count.hits++;
      grain('dust', at, scale(n, 2.4), Math.round(3 + 5 * big), 0.9, 0.09 + 0.1 * big, 0.9);
      grain('spark', at, scale(n, 3), 2, 2.2, 0.03, 0.3);
      sound('sqDirt', at, 6, 220, 0.45 + 0.35 * big, {stone: true});
    } else if (kind === EV.spark) {
      count.hits++;
      grain('spark', at, scale(n, 3.2), Math.round(5 + 9 * big), 2.6, 0.035 + 0.02 * big, 0.55);
      grain('spark', at, n, 1, 0, 0.26 + 0.2 * big, 0.05, 0);
      sound('sqClang', at, 8, 330, player ? 0.75 : 0.6);
    } else if (kind === EV.body) {
      count.hits++;
      grain('smoke', at, scale(n, 0.9), 3, 0.5, 0.10, 0.45);
      grain('spark', at, scale(n, 1.6), 3, 1.3, 0.03, 0.3);
      sound('npcHit', at, 7, player ? 420 : 160, player ? 0.8 : 0.5);
    } else if (kind === EV.blast || kind === EV.wreck) {
      const k = kind === EV.wreck ? 1.7 : 1;
      grain('spark', at, scale(up, 1), 2, 0, seenFrom(d, 2.6 * k, 0.012), 0.12, 0);
      grain('spark', at, scale(up, 4), Math.round(26 * k), 6.5, 0.07, 1.3);
      grain('ember', at, scale(up, 3), Math.round(8 * k), 3.4, 0.13, 1.6);
      grain('smoke', at, scale(up, 1.8), Math.round(16 * k), 2.3, 0.65 * k, 1.7);
      grain('dust', at, scale(up, 2.4), Math.round(26 * k), 3.6, 0.5 * k, 2.6, 0.6);
      lampAt = mad(at, up, 1.4); lampT = g.t; lampK = 900 * k;
      sound('sqBlast', at, 22, 1300, 1);
      shock(at, k);
    }
    void hot;
  }

  /** Read bullets and events (squads.rs, `squads_array`). */
  function read(a, from, n, stride, ev, evN, evS) {
    const eye = game();
    shots.length = 0;
    for (let i = 0; i < n && shots.length < N; i++) {
      const o = from + i * stride;
      const s = {id: a[o], gun: a[o + 1], pos: [a[o + 2], a[o + 3], a[o + 4]], dir: [a[o + 5], a[o + 6], a[o + 7]], speed: a[o + 8], side: a[o + 9], player: a[o + 10] > 0.5, flown: a[o + 11]};
      shots.push(s);
      // Past the helmet?
      const v = sub(eye, s.pos), along = dot(v, s.dir), was = side.get(s.id);
      if (was === true && along <= 0 && !s.player) {
        const p = mad(s.pos, s.dir, along), miss = dist(p, eye);
        if (miss < 5) { count.whiz++; R.sfx('sqWhiz', {gain: 0.75 * (1 - miss / 6), at: add(eye, scale(norm(sub(p, eye)), 1))}); }
      }
      side.set(s.id, along > 0);
    }
    if (side.size > 400) side.clear();
    let top = last;
    for (let i = 0; i < evN; i++) {
      const o = ev + i * evS, id = a[o];
      if (id <= last) continue;
      top = Math.max(top, id);
      if (last < 0 && R.core && a[o + 11] < (R.game.ship?.t ?? 0) - 0.3) continue;
      event(a[o + 1], [a[o + 2], a[o + 3], a[o + 4]], [a[o + 5], a[o + 6], a[o + 7]], a[o + 8], a[o + 9] > 0.5, a[o + 10] > 0.5);
    }
    // A new world counts from the start again.
    if (evN && a[ev + (evN - 1) * evS] < last) top = a[ev + (evN - 1) * evS];
    last = top;
  }

  function streak(k, pos, dir, length, r, color, a) {
    D.set(dir[0], dir[1], dir[2]);
    M.compose(P.set(pos[0], pos[1], pos[2]), Q.setFromUnitVectors(Z, D), Sc.set(r, r, length));
    im.setMatrixAt(k, M);
    im.instanceColor.setXYZ(k, color.r * a, color.g * a, color.b * a);
  }
  function draw(eye, dt) {
    let k = 0, b = 0;
    for (const s of shots) {
      const rel = sub(s.pos, eye), d = Math.max(0.5, len(rel)), hot = s.side > 0.5 ? 1 : 0;
      if (s.gun === GUN.rocket) {
        if (b < 8) { D.set(s.dir[0], s.dir[1], s.dir[2]); body.setMatrixAt(b++, M.compose(P.set(rel[0], rel[1], rel[2]), Q.setFromUnitVectors(Z, D), Sc.set(1, 1, 1))); }
        const tail = mad(s.pos, s.dir, -0.35);
        if (dt > 0) { grain('spark', tail, scale(s.dir, -4), 2, 0.7, 0.24, 0.09, 0.03); grain('smoke', tail, scale(s.dir, -2), 1, 0.35, 0.22, 1.5, 0.04); }
        streak(k++, sub(tail, eye), s.dir, 1.5, Math.max(0.07, d * 0.0016), GLOW[1], 0.8);
        continue;
      }
      const heavy = s.gun === GUN.heavy, own = HAND[s.gun], G = (heavy || s.gun === GUN.light ? HEAVY : GLOW)[hot];
      const L = Math.min(s.flown + 0.2, Math.max(clamp(s.speed * 0.028, 3, 12) * (heavy ? 1.15 : 0.85), d * 0.022)) * (own?.[6] ?? 1);
      // One that passes the eyes stays a thread of light: its nearest point counts.
      const back = clamp(dot(rel, s.dir), 0, L), near = Math.hypot(rel[0] - s.dir[0] * back, rel[1] - s.dir[1] * back, rel[2] - s.dir[2] * back);
      const r = Math.min(Math.max(heavy ? 0.035 : 0.02, d * (heavy ? 0.00105 : 0.00075)), near * 0.0035) * (own?.[7] ?? 1);
      // From the eyes' own gun it starts thin, so it never fills the glass.
      const shy = s.player ? clamp(s.flown / 30, 0.15, 1) : 1;
      C.copy(G).lerp(WHITE, 0.55);
      streak(k++, rel, s.dir, L, r * shy, C, 1.7);
      streak(k++, mad(rel, s.dir, 0.3), s.dir, L * 1.15, r * 3.1 * shy, G, 0.28);
    }
    im.count = k; im.visible = k > 0; body.count = b; body.visible = b > 0;
    if (k) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
    if (b) body.instanceMatrix.needsUpdate = true;
    const age = g.t - lampT;
    lamp.intensity = age >= 0 && age < 0.45 ? lampK * Math.pow(1 - age / 0.45, 2) : 0;
    if (lamp.intensity > 0) { const q = sub(lampAt, eye); lamp.position.set(q[0], q[1], q[2]); }
  }
  const WHITE = new THREE.Color(3, 3, 3);
  /** On foot a blast near throws the look about for a moment. */
  function step(dt) {
    if (jolt < 0.01) { jolt = 0; return; }
    if (g.head && dt > 0) { g.head.pitch += (Math.random() - 0.45) * 0.055 * jolt; g.head.yaw += (Math.random() - 0.5) * 0.06 * jolt; }
    jolt *= Math.exp(-dt * 7);
  }
  return {read, draw, step, sound, shock, shots, count};
}
