// ================= combat, wave 1: pirates pull K-12 out of the corridor on the run to the belt =================
// Ported from Misha's slice A «Бой, срез А: кабина» (ref-misha-combat-arcade.html), adapted to the freighter instead of
// pasted in as a second engine. Taken from it, and only this (DECISIONS.md, «Что взято из среза А Миши», has the list):
//  - the lead solution: intercept() is the same quadratic, |P + Vr t| = s t, and the lead point drawn on the visor;
//  - bolts: speeds 950 ours / 520 theirs, closest-pass hit test segDist() on the segment a bolt sweeps in a frame,
//    one InstancedMesh of 160 per side;
//  - the enemy loop: attack / break with a random aim jitter, turn-limited steering, fire only inside .07 rad and 800 m;
//  - heat: +.022 per shot on weapons power (else +.034), .33/s cooling, overheat at 1, clears under .35; gimbal assist
//    inside .05 rad of the lead; fire cadence .085 s on weapons power, else .12 s;
//  - shield first, then hull, with trauma; shield regen faster and sooner on shield power;
//  - the visor: brackets, the lead and its dashed line, shield / hull / heat bars, a red hit vignette, cracks when the
//    hull is under 60 (since ПВ-033 П0 it is drawn 1:1 on its own layer in Star Citizen's layout, see «the visor» below);
//  - the head: trauma, plus a lean against the turn rate (since П0 the trauma moves the eye in the cabin, no turn);
//  - the safety switch you flip by hand: hold F to look around, look at the switch, click;
//  - the headless pilot behind __combat.simulate (aims at the lead, fires when close), after __arcade.simulate.
// Not taken: Misha's drones' bodies, his arena, his own ship and flight model, his menus. The ship, its flight, its
// radio, its screens and its corridor are the cargo slice's own.
// What is new here: named standard modules that take the damage and a wear log, pirates who want the cargo and so go
// for the engine and the shield, the 30-second choice (run, drop a pallet, fight), the four outcomes, the escort
// staying at its patrol border, two S1 gun mounts on the hull and a weapons panel by the right knee.

// ---------- state ----------
// ph: '' | 'warn' (the 30 s ultimatum) | 'fight' | 'over' (an outcome is set, the corridor comes back in a few seconds)
const CMB = { on: false, ph: '', t: 0, warn: 30, choice: '', armed: false, guard: false, pw: 'b', pip: { w: 2, s: 2, e: 2 }, pwF: 0, heat: 0, hot: false, fcd: 0, gun: 0,
  shield: 100, hull: 100, sinceHit: 99, trauma: 0, hitF: 0, shF: 0, tgt: null, shots: 0, hits: 0, outcome: '', overT: 0, big: '', bigT: 0,
  alarm: 0, said: {}, sim: null, visT: 0, pvT: 0, giveUp: 150, endAt: 0, resumed: false,
  hm: { k: '', t: -9 }, hmSnd: 0, arcs: [], face: { f: 0, r: 0, b: 0, l: 0 }, cracks: [] };
// the power: three pools of 0..4 pips, six in all (after Elite's pips and Star Citizen's pools, ПВ-033 Б-7). Balance by
// default; keys 1/2/3 (or the panel's keys) pick a preset, the same key again goes back to balance.
const PW_SET = { b: { w: 2, s: 2, e: 2 }, w: { w: 4, s: 2, e: 0 }, s: { w: 1, s: 4, e: 1 }, e: { w: 0, s: 2, e: 4 } };
// what a pip buys: fire interval, heat per shot and damage by weapon pips; shield regen per second and the wait before
// it by shield pips; thrust and run charge by engine pips. Two pips is the old default; four is the old exclusive mode.
const PIP_W = { cd: [0, .16, .12, .1, .085], heat: [0, .04, .034, .028, .022], dmg: [0, 7, 8, 9, 10] };
const PIP_S = { rate: [0, 6, 10, 16, 22], wait: [9, 4.5, 3.5, 2.5, 2] };
const PIP_E = { thr: [.75, .88, 1, 1.12, 1.25], chg: [.6, .8, 1, 1.25, 1.5] };
const FIRE = { down: false };
// the standard modules (Star Citizen-style component slots); h is health 0..1, hp the points behind it
const MODS = {
  shield: { name: 'Генератор щита ГЩ-2 «Заслон»', short: 'ЩИТ', hp: 60, h: 1 },
  engine: { name: 'Маршевый двигатель МД-40', short: 'ДВИГ', hp: 80, h: 1 },
  life: { name: 'Жизнеобеспечение ЖО-3', short: 'ЖО', hp: 60, h: 1 },
  gunL: { name: 'Орудие S1 левое «Оса»', short: 'ОР Л', hp: 40, h: 1 },
  gunR: { name: 'Орудие S1 правое «Оса»', short: 'ОР П', hp: 40, h: 1 },
};
const MOD_KEYS = ['shield', 'engine', 'life', 'gunL', 'gunR'];
// the wear log: wear on a module comes only from an entry here (repairs and the hangar read this, not the bars)
const WEAR = [];
S.wear = WEAR;
const BOLT_V = 950, FOE_BOLT_V = 520;
const PATROL_R = 6000;   // the escort's patrol border, metres from СТ-400 (see 06f and DECISIONS.md)

// safe from files that load before this one (a const is out of reach until its file has run)
function cmbOn() { try { return CMB.on; } catch (err) { return false; } }
// thrust and charge read the engine; flyTick multiplies its acceleration by this
function cmbThrustK() { return (.2 + .8 * MODS.engine.h) * (CMB.on ? PIP_E.thr[CMB.pip.e] : 1); }

// ---------- temporaries: nothing is allocated in the per-frame loops ----------
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _f = V(), _up = V(0, 1, 0), _zero = V(), Z1 = V(0, 0, 1);
const _m4 = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _s = V(1, 1, 1);

// ---------- Misha's math ----------
// time for a bolt at speed s to meet a target at relative position P moving at relative velocity Vr; -1 if never
function intercept(P, Vr, s) {
  const a = Vr.dot(Vr) - s * s, b = 2 * P.dot(Vr), c = P.dot(P);
  if (Math.abs(a) < 1e-6) return b < 0 ? -c / b : -1;
  const disc = b * b - 4 * a * c; if (disc < 0) return -1;
  const r = Math.sqrt(disc), t1 = (-b - r) / (2 * a), t2 = (-b + r) / (2 * a);
  const t = Math.min(t1, t2) > 0 ? Math.min(t1, t2) : Math.max(t1, t2);
  return t > 0 ? t : -1;
}
// where to aim from `from` (moving at vFrom) to hit `to` (moving at vTo) with a bolt at speed s; writes into out
function leadPoint(from, vFrom, to, vTo, s, out) {
  _e.copy(to).sub(from); _f.copy(vTo).sub(vFrom);
  const t = intercept(_e, _f, s);
  return out.copy(to).addScaledVector(_f, t > 0 ? t : 0);
}
// closest distance from c to the segment a-b
function segDist(a, b, c) {
  _e.copy(b).sub(a); const L = _e.lengthSq();
  const t = L > 1e-9 ? clamp(_f.copy(c).sub(a).dot(_e) / L, 0, 1) : 0;
  return _f.copy(a).addScaledVector(_e, t).distanceTo(c);
}

// ---------- the pirates: human ships, scrappy, mismatched, nothing like the escort's clean darts ----------
const PCOL = { rust: 0x8a4a2a, primer: 0x6e7168, green: 0x5d6b4f, patch: 0xb8a23a, dark: 0x2a2a28, blue: 0x3d6aa0 };
const CY = (r1, r2, h, x, y, z, col, rx = Math.PI / 2, ry = 0, rz = 0, seg = 10) => ({ geo: new T.CylinderGeometry(r1, r2, h, seg), m: PM(x, y, z, rx, ry, rz), col });
const CN = (r, h, x, y, z, col, seg = 10) => ({ geo: new T.ConeGeometry(r, h, seg), m: PM(x, y, z, Math.PI / 2), col });
// nose toward +z (Object3D.lookAt convention), sizes in metres
const PIR_GEO = {
  // «Жадный»: a salvage tug with a claw, an interdictor dish bolted on top, four engines that do not match
  tug: () => {
    const P = [];
    P.push(BX(8, 5, 16, 0, 0, 0, PCOL.rust)); P.push(BX(8.1, 1.2, 6, 0, 1.4, -3, PCOL.primer));
    P.push(BX(5, 3, 5, 0, 3.6, 4, PCOL.primer)); P.push(BX(4, .8, .12, 0, 4.1, 6.56, 0x15120f, 0xffb070, 1.6));
    for (const s of [-1, 1]) {
      P.push(BX(1.2, 1.2, 9, s * 3.2, -1.2, 11.5, PCOL.dark, 0, 1, 0, -s * .12)); P.push(BX(1.8, 1.8, 1.6, s * 2.5, -1.2, 16.2, PCOL.patch, 0, 1, 0, -s * .5));
      P.push(BX(.2, 3, 4.5, s * 4.08, .2, 2 + s, s < 0 ? PCOL.green : PCOL.patch));
    }
    P.push(BX(.6, 3.4, .6, -2.4, 4.2, -3, PCOL.dark)); P.push(CY(3.4, 1.0, 1.0, -2.4, 6.4, -3, PCOL.primer, -.6, 0, 0, 14)); P.push(BX(.5, .5, .5, -2.4, 6.6, -2.6, 0x15120f, 0xb070ff, 3));
    [[-2.7, 1.7, 1.5], [2.7, 1.7, 1.1], [-2.7, -1.6, 1.2], [2.7, -1.6, 1.6]].forEach(([x, y, r], i) => {
      P.push(CY(r, r * 1.15, 3.4, x, y, -9.6, i % 2 ? PCOL.dark : PCOL.primer)); P.push(BX(r * 1.5, r * 1.5, .2, x, y, -11.4, 0x15120f, 0xff8a3a, 2.6));
    });
    P.push(BX(2.5, 2.5, .15, 4.06, -1.5, -5, PCOL.patch, 0, 1, 0, Math.PI / 2));
    return mergeParts(P);
  },
  // «Шнырь»: a pod on one big engine, one wing, and a cargo container welded on as the other wing
  dog: () => {
    const P = [];
    P.push(CY(1.6, 1.6, 7, 0, 0, 1, PCOL.green)); P.push(CN(1.6, 3, 0, 0, 6, PCOL.green));
    P.push(CY(2.2, 2.4, 5, 0, 0, -4.5, PCOL.dark)); P.push(BX(3.4, 3.4, .2, 0, 0, -7.1, 0x15120f, 0xff7a30, 2.8));
    P.push(BX(7, .4, 3.4, 4.6, 0, -.5, PCOL.primer, 0, 1, 0, 0, -.12)); P.push(BX(1.4, .45, 1.4, 7.4, -.3, -.6, PCOL.rust));
    P.push(BX(2.4, 2.4, 5, -3.6, -.3, -.5, PCOL.blue)); P.push(BX(2.46, .32, 5.06, -3.6, .6, -.5, PCOL.patch));
    P.push(BX(1.4, .6, 1.6, 0, 1.4, 3.5, 0x15120f, 0xff9a50, 1.1)); P.push(BX(.3, .3, 3, 0, -1.5, 5.5, PCOL.dark));
    return mergeParts(P);
  },
  // «Ржавый»: a mining drone with a drill, a cab grafted on and two tanks of different colours
  drill: () => {
    const P = [];
    P.push(BX(5, 4, 6, 0, 0, 0, PCOL.rust)); P.push(CN(1.9, 5, 0, -.3, 5.4, PCOL.primer, 12));
    P.push(CY(1.2, 1.2, 5, 3.4, -.5, -.5, PCOL.patch)); P.push(CY(1.1, 1.1, 4.4, -3.4, -.4, -.2, PCOL.green));
    for (const s of [-1, 1]) { P.push(CY(.8, .95, 2, s * 1.4, .9, -4, PCOL.dark)); P.push(BX(1.3, 1.3, .2, s * 1.4, .9, -5.1, 0x15120f, 0xff8a3a, 2.6)); }
    P.push(BX(.3, 2.6, .3, 1.5, 3.1, -1, PCOL.dark)); P.push(BX(3, .25, 3, -.5, 2.1, .5, PCOL.green, 0, 1, 0, .3, 0));
    P.push(BX(2.4, 1.6, 2, 0, 2.6, 1.6, PCOL.primer)); P.push(BX(2, .5, .1, 0, 2.9, 2.62, 0x15120f, 0xffb070, 1.3));
    return mergeParts(P);
  },
};
// who: the radio key; r: hit radius; hp0: points; sp: attack speed; turn: rad/s; dmg: per bolt; cd: between bolts
const PIR_DEF = [
  { id: 'tug', name: '«Жадный»', who: 'pirB', geo: 'tug', r: 11, hp0: 320, sh0: 120, sys0: 90, sp: 190, turn: .7, dmg: 6, cd: 1.05, burst: 2, hold: [-200, 70, -650], from: [-300, 120, -2600], eng: [[-2.7, 1.7, -11.6], [2.7, 1.7, -11.6], [-2.7, -1.6, -11.6], [2.7, -1.6, -11.6]], bea: [0, 5.4, 4] },
  { id: 'dog', name: '«Шнырь»', who: 'pirS', geo: 'dog', r: 7, hp0: 210, sh0: 70, sys0: 55, sp: 250, turn: 1.7, dmg: 4, cd: .22, burst: 4, hold: [480, -40, -150], from: [1800, 60, -700], eng: [[0, 0, -7.3]], bea: [0, 1.8, 1] },
  { id: 'drill', name: '«Ржавый»', who: 'pirR', geo: 'drill', r: 7, hp0: 210, sh0: 70, sys0: 55, sp: 235, turn: 1.55, dmg: 4, cd: .26, burst: 4, hold: [-520, 80, 120], from: [-1900, -80, -300], eng: [[-1.4, .9, -5.3], [1.4, .9, -5.3]], bea: [1.5, 4.5, -1] },
];
const PIRS = PIR_DEF.map(d => {
  const g = new T.Mesh(PIR_GEO[d.geo](), trafMat); g.visible = false; g.userData.cb = 1; g.frustumCulled = true; scene.add(g);
  const eng = d.eng.map(([x, y, z]) => lamp(g, x, y, z, 0xff7a30, d.id === 'tug' ? 4.5 : 4, 3));
  const bea = blinker(g, d.bea[0], d.bea[1], d.bea[2], 0xe2574c, 1.1, Math.random(), 3);
  // navigation lights after the usual rule (red on the left, green on the right, white at the tail), so a pirate reads as a
  // ship at fight range and not as a dot (ПВ-033 Б-4); their size is held to a few pixels at any range in pirLights
  const nav = [lamp(g, -d.r * .62, d.r * .1, 0, 0xff3a2a, 1.2, 4), lamp(g, d.r * .62, d.r * .1, 0, 0x3aff7a, 1.2, 4), lamp(g, 0, d.r * .25, -d.r * .7, 0xffffff, 1.2, 3)];
  return Object.assign({}, d, { g, eng, bea, nav, sh: d.sh0, sys: d.sys0, shT: 9, hitF: 0, pos: g.position, vel: V(), fwd: V(0, 0, 1), hp: d.hp0, st: 'off', t: 0, cdT: 0, shot: 0, jit: V(), jitT: 0, spin: V(), aimP: V(), vis: false });
});
function pirAlive(p) { return p.st !== 'off' && p.st !== 'gone'; }
function pirArmed(p) { return p.st === 'attack' || p.st === 'break' || p.st === 'dock' || p.st === 'hold' || p.st === 'arrive'; }

// ---------- bolts: one instanced mesh per side, pooled ----------
const BOLTS = (() => {
  const mk = (col, len, w, k) => {
    const im = new T.InstancedMesh(new T.BoxGeometry(w, w, 1), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(k), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), 160);
    im.count = 0; im.frustumCulled = false; im.userData.cb = 1; scene.add(im);
    const pool = []; for (let i = 0; i < 160; i++) pool.push({ p: V(), o: V(), v: V(), life: 0, dmg: 0, src: null });
    return { im, pool, n: 0, len };
  };
  // ours a cyan tracer, theirs orange-red: colour, not a white plank, says whose bolt it is (ПВ-033 Б-2, Everspace 2)
  return { ours: mk(0x3fd8ff, 16, .45, 2.4), theirs: mk(0xff5a2a, 12, .6, 3.2) };
})();
function boltAdd(B, from, vel, life, dmg, src) {
  if (B.n >= B.pool.length) return;
  const b = B.pool[B.n++]; b.p.copy(from); b.o.copy(from); b.v.copy(vel); b.life = life; b.dmg = dmg; b.src = src;
}
// ---------- blasts: pooled glow sprites for hits, muzzle flashes and the disabled ships' sparks ----------
const BLAST = [];
for (let i = 0; i < 14; i++) { const s = lamp(scene, 0, -1e5, 0, 0xffa060, 1, 4); s.visible = false; BLAST.push({ s, t: 9, dur: .4, size: 4 }); }
let blastI = 0;
function blastAt(p, size, dur, col) {
  const b = BLAST[blastI = (blastI + 1) % BLAST.length]; b.s.position.copy(p); b.t = 0; b.dur = dur; b.size = size; b.s.visible = true;
  b.s.material.color.set(col || 0xffa060).multiplyScalar(4);
}

// ---------- the guns: two fixed forward S1 mounts on the nose cheeks, visible on the hull ----------
// ship frame: nose -z; the cockpit walls end at x ±2.95, the nose tapers from z -17.25
const MUZ = [V(-3.12, 1.5, -17.05), V(3.12, 1.5, -17.05)];
const GUNS = [];
{
  const base = std({ color: 0x3a4148, metalness: .7, roughness: .4 }), dark = std({ color: 0x15181b, metalness: .6, roughness: .5 });
  for (const [i, s] of [-1, 1].entries()) {
    const m = new T.Group(); m.position.set(s * 3.12, 1.5, -14.6); SHIP.add(m);
    box(.18, .9, 1.6, base, -s * .09, 0, 0, m);                             // the mount plate on the hull wall: the S1 hardpoint
    const ring = cyl(.34, .34, .16, dark, 14, m); ring.rotation.z = Math.PI / 2; ring.position.x = s * .1;   // the gimbal ring
    box(.42, .42, 1.3, base, s * .2, 0, -.5, m);                           // the housing
    const bar = cyl(.08, .1, 1.5, dark, 10, m); bar.rotation.x = Math.PI / 2; bar.position.set(s * .2, 0, -1.85);   // the barrel
    screen(m, .3, .14, 64, 32, (c, w, h) => label(c, w, h, 'S1', { bg: '#b8a23a', fg: '#15181c' }), V(s * .413, 0, -.25), s * Math.PI / 2);   // the size plate, outboard
    const fl = lamp(SHIP, MUZ[i].x, MUZ[i].y, MUZ[i].z - .2, 0x9ff0ff, .1, 5); fl.visible = false;
    GUNS.push({ m, fl, k: 0 });
  }
}
// ---------- the shield bubble: a back-faced ellipsoid around the hull that flashes when it takes a bolt ----------
const BUBBLE = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.MeshBasicMaterial({ color: 0x63d3d8, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.BackSide, toneMapped: false }));
BUBBLE.scale.set(9, 7, 18); BUBBLE.position.set(0, 3, -2); BUBBLE.visible = false; BUBBLE.userData.cb = 1; BUBBLE.renderOrder = 4; SHIP.add(BUBBLE);
// where bolts hit the freighter: three spheres along the hull, each with the modules it can reach
const ZONES = [
  { p: V(0, 2.5, -13), r: 6, mods: [['gun', .55], ['life', .45]] },
  { p: V(0, 3, -3), r: 6.5, mods: [['shield', .6], ['life', .4]] },
  { p: V(0, 3, 8), r: 7, mods: [['engine', .85], ['shield', .15]] },
];
const ZW = ZONES.map(() => V());
const ENGINE_PT = V(0, 3, 11);

// ---------- the weapons panel by the pilot's right knee: the safety, the power split, the cargo drop ----------
// a small panel on a post, to the right of the switch strip and under the camera screen; it faces the eye. Text on it is
// sized for its distance (~1 m): 38 px on its 512 px canvas, about 20 px on a Full HD screen (the MF rule in 06d).
const PW_NAME = { b: 'БАЛАНС', w: 'БОЙ', s: 'ЩИТ', e: 'БЕГ' }, PW_LONG = { b: 'баланс 2·2·2', w: 'бой: оружие 4, щит 2', s: 'щит 4, оружие и двигатель по 1', e: 'бег: двигатель 4, щит 2, оружие без питания' };
const WP = { g: null, face: null, arm: null, guardM: null, btn: {}, dropG: null, key: '' };
{
  const g = new T.Group(); g.position.set(.72, 2.04, -14.3);
  const e = SEAT_EYE.clone().sub(g.position); g.rotation.set(-Math.atan2(e.y, Math.hypot(e.x, e.z)), Math.atan2(e.x, e.z), 0, 'YXZ'); SHIP.add(g); WP.g = g;
  const bez = std({ color: 0x15191d, metalness: .5, roughness: .5 }), key = std({ color: 0x262b31, metalness: .4, roughness: .6 });
  box(.42, .24, .04, bez, 0, 0, -.02, g);
  { const post = box(.05, .5, .05, bez, 0, -.32, -.06, g); post.castShadow = false; }
  box(.42, .008, .008, glow(0xe2574c, 1.6), 0, .121, .001, g);
  const L = (px, py) => V((px / 512 - .5) * .4, (.5 - py / 282) * .22, 0);
  WP.face = screen(g, .4, .22, 512, 282, (c, w, h) => drawWeapPanel(c, w, h), V(0, 0, .0015), 0);
  WP.face.material.color.setScalar(1.6);
  // the safety: a red flip cover over a lever (Misha's arming switch)
  { const p = L(66, 104), s = new T.Group(); s.position.copy(p); g.add(s);
    box(.05, .05, .012, key, 0, 0, .006, s);
    WP.arm = new T.Group(); WP.arm.position.z = .012; s.add(WP.arm); WP.arm.userData.cb = 1;
    const lv = box(.012, .012, .045, HM.chrome, 0, 0, .022, WP.arm); lv.userData.cb = 1; const tip = box(.018, .018, .014, HM.red, 0, 0, .045, WP.arm); tip.userData.cb = 1;
    WP.guardM = new T.Group(); WP.guardM.position.set(0, .03, .014); s.add(WP.guardM); WP.guardM.userData.cb = 1;
    const cv = box(.056, .06, .05, new T.MeshStandardMaterial({ color: 0xc8322a, roughness: .45, transparent: true, opacity: .82 }), 0, -.03, .025, WP.guardM); cv.userData.cb = 1;
    const hit = box(.11, .11, .09, HM.off, 0, 0, .04, s); hit.userData.pick = 'cbArm'; }
  // the cargo drop: a yellow-black guarded push button
  { const p = L(446, 104), s = new T.Group(); s.position.copy(p); g.add(s);
    box(.05, .05, .01, M.hazard, 0, 0, .005, s);
    WP.dropB = box(.03, .03, .014, M.yellow, 0, 0, .014, s); WP.dropB.userData.cb = 1;
    const hit = box(.1, .1, .08, HM.off, 0, 0, .04, s); hit.userData.pick = 'cbDrop'; }
  // the power split: three square keys that light from the face plate under them
  for (const [k, px] of [['w', 92], ['s', 256], ['e', 420]]) {
    const p = L(px, 182), b = box(.06, .034, .012, key, p.x, p.y, .007, g); b.userData.cb = 1; WP.btn[k] = b;
    const hit = box(.11, .06, .07, HM.off, p.x, p.y, .03, g); hit.userData.pick = 'cbPw:' + k;
  }
  // rounded edges like everything else in reach of the pilot (the pass in 06g ran before this panel existed)
  g.traverse(o => {
    if (!o.isMesh || o.geometry.type !== 'BoxGeometry' || o.material.visible === false || !plainBox(o.geometry)) return;
    const pr = o.geometry.parameters, mn = Math.min(pr.width, pr.height, pr.depth);
    const ng = roundBoxGeo(pr.width, pr.height, pr.depth, Math.min(.012, mn * .3), mn > .02 ? 2 : 1); boxUV(ng, o, .5); o.geometry = ng;
  });
}
function drawWeapPanel(c, w, h) {
  c.fillStyle = '#10151a'; c.fillRect(0, 0, w, h);
  if (!S.power) return;
  fitTxt(c, 'ОРУЖИЕ · P', 150, 10, 200, 38, '#e2574c', 700, FT, 30);
  // the safety's caption: the state in its colour, big
  fitTxt(c, CMB.armed ? 'БОЕВОЕ' : CMB.guard ? 'КОЛПАЧОК' : 'ПРЕДОХР.', 118, 84, 250, 38, CMB.armed ? '#ff6a4a' : CMB.guard ? '#f0b22e' : '#7fd8a0', 700, FT, 30);
  fitTxt(c, 'СБРОС', 446, 136, 130, 34, '#f0b22e', 700, FT, 28, 'center');
  // the heat strip along the top right
  c.fillStyle = '#1d252c'; c.fillRect(372, 22, 128, 14); c.fillStyle = CMB.hot ? '#ff5a3a' : '#f0b22e'; c.fillRect(372, 22, 128 * clamp(CMB.heat, 0, 1), 14);
  for (const [k, px] of [['w', 92], ['s', 256], ['e', 420]]) {
    const on = CMB.pw === k;
    c.fillStyle = on ? (k === 'w' ? '#a03a2a' : k === 's' ? '#2a7f86' : '#9a7a22') : '#1a2026'; c.fillRect(px - 64, 160, 128, 44);
    // the pips of this key's system over it: weapons, shield, engine
    const n = CMB.pip[k]; for (let j = 0; j < 4; j++) { c.fillStyle = j < n ? (k === 'w' ? '#ff6a4a' : k === 's' ? '#63d3d8' : '#f0b22e') : '#26303a'; c.fillRect(px - 60 + j * 31, 146, 27, 9); }
    fitTxt(c, PW_NAME[k], px, 214, 150, 38, on ? '#F3F1EC' : '#7d8a96', 700, FT, 30, 'center');
  }
}
function wpKey() { return [S.power ? 1 : 0, CMB.armed, CMB.guard, CMB.pw, CMB.pip.w, CMB.pip.s, CMB.pip.e, Math.round(CMB.heat * 20), CMB.hot].join('|'); }
function wpTick(dt) {
  const k = wpKey(); if (k !== WP.key) { WP.key = k; WP.face.userData.tex.redraw(); }
  WP.guardM.rotation.x = lerp(WP.guardM.rotation.x, CMB.guard || CMB.armed ? -1.9 : 0, 1 - Math.exp(-dt * 18));
  WP.arm.rotation.x = lerp(WP.arm.rotation.x, CMB.armed ? -.55 : .55, 1 - Math.exp(-dt * 25));
  for (const k2 in WP.btn) WP.btn[k2].position.z = CMB.pw === k2 ? .003 : .007;
}
const LIFE_CB = {
  cbArm() {
    if (!S.power) { play('deny'); return say('Борт обесточен'); }
    if (CMB.armed) { CMB.armed = false; CMB.guard = false; play('switch'); return say('Оружие на предохранителе'); }
    if (!CMB.guard) { CMB.guard = true; play('guard'); return say('Колпачок поднят. Ещё клик: боевой режим'); }
    CMB.armed = true; play('switch'); say('Оружие: боевое. ЛКМ огонь, T цель');
    if (CMB.on && CMB.ph === 'warn') cmbFight('arm');
  },
  cbDrop() {
    if (!CMB.on || CMB.ph === 'over') { play('deny'); return say('Сброс груза только при перехвате'); }
    if (!CMB.dropArm) { CMB.dropArm = true; CMB.dropT = now; play('guard'); return say('Сброс груза: ещё раз, чтобы отдать платформу. Или B дважды'); }
    cmbDrop();
  },
};
for (const k of ['w', 's', 'e']) LIFE_CB['cbPw:' + k] = () => cmbPower(k);
Object.assign(LIFE, LIFE_CB);
Object.assign(LIFE_NAME, {
  cbArm: () => CMB.armed ? 'Оружие: на предохранитель' : CMB.guard ? 'Оружие: боевой режим' : 'Предохранитель оружия: поднять колпачок',
  cbDrop: () => CMB.dropArm ? 'Сбросить платформу пиратам' : 'Сброс груза: снять защиту',
  'cbPw:w': () => 'Питание: бой (1)', 'cbPw:s': () => 'Питание: щит (2)', 'cbPw:e': () => 'Питание: бег (3)',
});
function cmbPower(k) {
  if (!S.power) { play('deny'); return; }
  if (CMB.pw === k && k !== 'b') k = 'b';   // the same preset again: back to balance
  if (CMB.pw === k) return;
  CMB.pw = k; Object.assign(CMB.pip, PW_SET[k]); CMB.pwF = 1;
  // each preset has its own sound: a rising pair for the guns, a soft sweep for the shield, a low pulse for the engine
  if (k === 'w') { play('click'); cmbSfx('pwW'); } else if (k === 's') { play('click'); cmbSfx('pwS'); } else if (k === 'e') { play('click'); cmbSfx('pwE'); } else { play('click'); cmbSfx('pwB'); }
  say('Питание: ' + PW_LONG[k]);
}

// ---------- the visor: the helmet's projection, drawn 1:1 in screen pixels ----------
// The carrier is the pilot's helmet visor (BODY-3). It is drawn on its own transparent canvas laid over the frame pixel for
// pixel, so a 20 px letter is 20 px on the screen: the old plane at .4 m stretched a 1024x576 canvas 1.32 times and the
// letters came out 27-32 px (ПВ-033 Б-6). Layout after Star Citizen's HUD: own ship left of the centre, the target right
// of it, the centre holds only the sight (the cross where the guns converge, the lead, the hit marker, the damage arcs);
// the ultimatum and the run charge on top, the radio as one band low in the frame. No text in the centre third.
// Sizes go with the frame height (u = 1 at 1080 px): letters 20-26 px at Full HD, never under 18 (ПВ-026).
const VIS = { c: null, g: null, w: 1920, h: 1080, on: false, u: 1 };
if (!TEST) { VIS.c = document.getElementById('visor'); VIS.g = VIS.c ? VIS.c.getContext('2d') : null; }
const VC = { red: '#ff5a3a', amber: '#f0b22e', cyan: '#63d3d8', green: '#7fd8a0', ink: '#e8eef2', dim: 'rgba(232,238,242,.6)', bg: 'rgba(4,10,14,.6)', orange: '#ff9a3a' };
// world point to visor pixels; null when it is behind the eye
function visPt(p, out) {
  _d.copy(p).project(camera);
  if (_d.z > 1) return null;
  out[0] = (_d.x + 1) / 2 * VIS.w; out[1] = (1 - _d.y) / 2 * VIS.h; return out;
}
// pixels per radian at the centre of the frame
function visPxRad() { return VIS.h / 2 / Math.tan(camera.fov * Math.PI / 360); }
const _vp = [0, 0], _vl = [0, 0], _vb = [0, 0], _vm = new T.Matrix4();
const vf = n => Math.max(n >= 18 ? 18 : n, Math.round(n * clamp(VIS.u, .8, 1.6)));
function vtxt(c, s, x, y, size, col, align = 'left', wt = 600, font = FT) { c.font = wt + ' ' + vf(size) + 'px ' + font; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'top'; c.fillText(s, x, y); c.textAlign = 'left'; }
// a labelled bar: the label on the left, the value on the right, the bar under them; returns the next row's y
function vbar(c, x, y, w, k, col, lab, val) {
  vtxt(c, lab, x, y, 20, col, 'left', 600, FT);
  if (val !== undefined) vtxt(c, val, x + w, y, 20, col, 'right', 600, FM);
  const by = y + vf(25), bh = vf(7);
  c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x, by, w, bh);
  c.fillStyle = col; c.fillRect(x, by, w * clamp(k, 0, 1), bh);
  return by + bh + vf(10);
}
function vpanel(c, x, y, w, h) { c.fillStyle = VC.bg; c.fillRect(x, y, w, h); }
// where the guns point: they converge at the target's range (Star Citizen's fixed-gun convergence), 600 m with no target
const BORE = V();
function boreAt(out) {
  const t = CMB.tgt, D = t && pirAlive(t) && t.st !== 'disabled' ? clamp(t.pos.distanceTo(SHIP.position), 120, 1500) : 600;
  SHIP.updateMatrixWorld();
  return out.set(0, 1.5, -17.05 - D).applyMatrix4(SHIP.matrixWorld);
}
// a direction on the screen toward a world point, also for points behind the eye: the angle in screen terms (0 is right,
// y down) and whether the point is inside the frame
function visDir(p) {
  _vm.copy(camera.matrixWorldInverse); _d.copy(p).applyMatrix4(_vm);
  const inFront = _d.z < 0;
  let a = Math.atan2(-_d.y, _d.x); if (Math.abs(_d.x) + Math.abs(_d.y) < 1e-6) a = Math.PI / 2;
  return { a, inFront };
}
function drawVisor(c, w, h) {
  VIS.w = w; VIS.h = h; VIS.u = h / 1080;
  c.clearRect(0, 0, w, h);
  if (!CMB.on && CMB.bigT <= 0 && !CMB.armed) return;
  const u = VIS.u, cx = w / 2, cy = h / 2, R = visPxRad();
  // the red vignette after a hull hit
  if (CMB.hitF > .02) {
    const g = c.createRadialGradient(cx, cy, h * .35, cx, cy, h * 1.05); g.addColorStop(0, 'rgba(255,40,20,0)'); g.addColorStop(1, 'rgba(255,40,20,' + (CMB.hitF * .5).toFixed(3) + ')');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  // cracks in the visor glass once the hull is under 60, where the hits came from (CMB.cracks, from cmbHitShip)
  if (CMB.hull < 60 && CMB.cracks.length) {
    c.strokeStyle = 'rgba(220,235,245,.4)'; c.lineWidth = 1.5;
    for (const k of CMB.cracks) {
      let x = cx + Math.cos(k.a) * h * k.r, y = cy + Math.sin(k.a) * h * k.r; c.beginPath(); c.moveTo(x, y);
      for (let j = 1; j < 6; j++) { x += (((k.s * 53 + j * 97) % 90) - 45) * u; y += (((k.s * 71 + j * 43) % 70) - 35) * u; c.lineTo(x, y); }
      c.stroke();
    }
  }
  if (!(CMB.on || CMB.armed)) { visBanner(c); return; }
  const eye = camera.position;
  for (const p of PIRS) p.vis = '';
  // brackets on every pirate in the frame, an arrow on the frame's edge to every one outside it (ПВ-033 Б-4)
  for (const p of PIRS) {
    if (!pirAlive(p) || !p.g.visible || bdOwns(p)) continue;
    const isT = CMB.tgt === p, col = p.st === 'disabled' ? '#9aa6ad' : isT ? VC.red : VC.amber;
    const on = visPt(p.pos, _vp) && _vp[0] > 30 * u && _vp[0] < w - 30 * u && _vp[1] > 30 * u && _vp[1] < h - 30 * u;
    if (on) {
      const d = p.pos.distanceTo(eye), s = clamp(p.r * 1.3 * R / d, 12 * u, 70 * u);
      c.strokeStyle = col; c.lineWidth = isT ? 3 : 2; c.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = _vp[0] + sx * s, y = _vp[1] + sy * s; c.moveTo(x - sx * s * .45, y); c.lineTo(x, y); c.lineTo(x, y - sy * s * .45); }
      c.stroke();
      if (isT) { c.beginPath(); c.moveTo(_vp[0], _vp[1] - s - 9 * u); c.lineTo(_vp[0] - 6 * u, _vp[1] - s - 17 * u); c.lineTo(_vp[0] + 6 * u, _vp[1] - s - 17 * u); c.closePath(); c.fillStyle = col; c.fill(); }
      p.vis = 'frame';
    } else {
      const { a } = visDir(p.pos), ex = cx + Math.cos(a) * (w / 2 - 70 * u), ey = cy + Math.sin(a) * (h / 2 - 70 * u);
      c.save(); c.translate(ex, ey); c.rotate(a); c.fillStyle = col; c.globalAlpha = isT ? 1 : .85;
      const k = (isT ? 20 : 15) * u; c.beginPath(); c.moveTo(k, 0); c.lineTo(-k * .7, -k * .75); c.lineTo(-k * .35, 0); c.lineTo(-k * .7, k * .75); c.closePath(); c.fill();
      c.restore();
      p.vis = 'arrow';
    }
  }
  // the sight: where the guns converge; the gimbal circle around it (inside it the guns swing to the lead)
  const bp = visPt(boreAt(BORE), _vb) ? _vb : [cx, cy];
  const t = CMB.tgt, live = t && pirAlive(t) && t.st !== 'disabled';
  const gr = CMB_GIMBAL * R;
  if (live && CMB.lead && visPt(CMB.leadP, _vl)) {
    if (visPt(t.pos, _vp)) { c.strokeStyle = 'rgba(255,120,90,.7)'; c.lineWidth = 1.5; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(_vp[0], _vp[1]); c.lineTo(_vl[0], _vl[1]); c.stroke(); c.setLineDash([]); }
    // the lead point: a diamond, green when it sits inside the gimbal circle
    const lc = CMB.onBore ? VC.green : VC.red, k = 11 * u;
    c.strokeStyle = lc; c.lineWidth = 2.5; c.beginPath(); c.moveTo(_vl[0], _vl[1] - k); c.lineTo(_vl[0] + k, _vl[1]); c.lineTo(_vl[0], _vl[1] + k); c.lineTo(_vl[0] - k, _vl[1]); c.closePath(); c.stroke();
    c.beginPath(); c.arc(_vl[0], _vl[1], 2.5 * u, 0, 7); c.fillStyle = lc; c.fill();
  }
  const armed = CMB.armed && CMB.pip.w > 0;
  c.strokeStyle = CMB.onBore && armed ? 'rgba(127,216,160,.55)' : 'rgba(99,211,216,.35)'; c.lineWidth = 1.5;
  c.beginPath(); c.arc(bp[0], bp[1], gr, 0, 7); c.stroke();
  const crossC = CMB.hot ? (now % .4 < .2 ? VC.red : VC.amber) : armed ? VC.red : 'rgba(99,211,216,.8)';
  c.strokeStyle = crossC; c.lineWidth = 2; c.beginPath();
  const q = 7 * u, Q = 18 * u;
  c.moveTo(bp[0] - Q, bp[1]); c.lineTo(bp[0] - q, bp[1]); c.moveTo(bp[0] + q, bp[1]); c.lineTo(bp[0] + Q, bp[1]);
  c.moveTo(bp[0], bp[1] + q); c.lineTo(bp[0], bp[1] + Q); c.stroke();
  c.beginPath(); c.arc(bp[0], bp[1], 1.6 * u, 0, 7); c.fillStyle = crossC; c.fill();
  // the hit marker on the sight: four ticks, one look and one sound per kind of hit (ПВ-033 Б-2)
  visHitMarker(c, bp[0], bp[1], u);
  // the damage arcs around the sight: from where the bolts that hit us came (ПВ-033 Б-3)
  for (const d of CMB.arcs) {
    const k = 1 - (now - d.t) / 1.3; if (k <= 0) continue;
    c.strokeStyle = d.sh ? 'rgba(127,233,255,' + (k * .9).toFixed(3) + ')' : 'rgba(255,80,50,' + k.toFixed(3) + ')';
    c.lineWidth = (d.sh ? 4 : 7) * u; c.beginPath(); c.arc(bp[0], bp[1], 120 * u, d.a - .4, d.a + .4); c.stroke();
  }
  visOwn(c, w, h, u);
  visTarget(c, w, h, u);
  visTop(c, w, h, u);
  visRadio(c, w, h, u);
  visBanner(c);
}
// the hit marker: shield = thin cyan ticks, hull = white, system = orange with a dot, out of action = a big red X and a ring
function visHitMarker(c, x, y, u) {
  const H = CMB.hm; if (!H.k) return;
  const dur = H.k === 'kill' ? .7 : .28, k = 1 - (now - H.t) / dur; if (k <= 0) { H.k = ''; return; }
  const st = { shield: [VC.cyan, 2, 10, 20], hull: ['#ffffff', 3, 10, 22], sys: [VC.orange, 3.5, 11, 25], kill: [VC.red, 4, 12, 32] }[H.k];
  c.globalAlpha = Math.min(1, k * 1.6); c.strokeStyle = st[0]; c.lineWidth = st[1] * u; c.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(x + sx * st[2] * u, y + sy * st[2] * u); c.lineTo(x + sx * st[3] * u, y + sy * st[3] * u); }
  c.stroke();
  if (H.k === 'sys') { c.beginPath(); c.arc(x, y, 4 * u, 0, 7); c.fillStyle = st[0]; c.fill(); }
  if (H.k === 'kill') { c.lineWidth = 2.5 * u; c.beginPath(); c.arc(x, y, 40 * u * (1.2 - k * .2), 0, 7); c.stroke(); }
  c.globalAlpha = 1;
}
// own ship, left of the centre third: speed and throttle, the guns, the shield faces, the hull, the modules, the power
function visOwn(c, w, h, u) {
  const pw = 300 * u, x = w / 2 - w / 6 - 24 * u - pw, y0 = h * .45;
  const sp = SH.vel.length();
  let y = y0;
  vpanel(c, x - 12 * u, y - 10 * u, pw + 24 * u, 330 * u);
  vtxt(c, Math.round(sp) + ' м/с', x, y, 26, VC.cyan, 'left', 700, FM);
  c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x + 150 * u, y + 10 * u, pw - 150 * u, 8 * u);
  c.fillStyle = VC.cyan; c.fillRect(x + 150 * u, y + 10 * u, (pw - 150 * u) * clamp(SH.thr, 0, 1), 8 * u);
  y += 40 * u;
  // the guns: safe or live, and the heat
  const gun = !CMB.armed ? ['ПРЕДОХР.', VC.green] : CMB.pip.w <= 0 ? ['БЕЗ ПИТАНИЯ', VC.amber] : CMB.hot ? ['ПЕРЕГРЕВ', VC.red] : ['БОЕВОЕ', VC.red];
  vtxt(c, 'ОРУЖИЕ', x, y, 20, VC.dim, 'left', 600, FT); vtxt(c, gun[0], x + 92 * u, y, 20, gun[1], 'left', 700, FT);
  c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x + 210 * u, y + 8 * u, pw - 210 * u, 7 * u);
  c.fillStyle = CMB.hot ? VC.red : VC.amber; c.fillRect(x + 210 * u, y + 8 * u, (pw - 210 * u) * clamp(CMB.heat, 0, 1), 7 * u);
  y += 36 * u;
  // the shield faces: the ship from above in a ring of four arcs, each lit when a bolt lands on that face
  { const sx = x + 46 * u, sy = y + 46 * u, r = 38 * u, k = clamp(CMB.shield / 100, 0, 1);
    c.strokeStyle = 'rgba(232,238,242,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, sy - 18 * u); c.lineTo(sx + 9 * u, sy + 4 * u); c.lineTo(sx + 9 * u, sy + 18 * u); c.lineTo(sx - 9 * u, sy + 18 * u); c.lineTo(sx - 9 * u, sy + 4 * u); c.closePath(); c.stroke();
    const faces = [['f', -Math.PI / 2], ['r', 0], ['b', Math.PI / 2], ['l', Math.PI]];
    for (const [f, a] of faces) {
      const fl = CMB.face[f], base = k <= 0 ? 'rgba(255,90,58,.35)' : 'rgba(99,211,216,' + (.25 + .6 * k).toFixed(2) + ')';
      c.strokeStyle = fl > .05 ? 'rgba(220,250,255,' + (.5 + fl * .5).toFixed(2) + ')' : base; c.lineWidth = (5 + fl * 4) * u;
      c.beginPath(); c.arc(sx, sy, r, a - .62, a + .62); c.stroke();
    }
    const bx = x + 104 * u, bw = pw - 104 * u;
    let yy = vbar(c, bx, y, bw, CMB.shield / 100, CMB.shF > .1 ? '#bff6ff' : VC.cyan, 'ЩИТ', Math.round(CMB.shield));
    vbar(c, bx, yy, bw, CMB.hull / 100, CMB.hull < 35 ? VC.red : CMB.hull < 60 ? VC.amber : VC.green, 'КОРПУС', Math.round(CMB.hull));
  }
  y += 104 * u;
  // the modules: five cells, colour first; the name under each
  { const cw = pw / 5;
    MOD_KEYS.forEach((k, i) => {
      const m = MODS[k], col = m.h <= 0 ? VC.red : m.h < .5 ? VC.amber : VC.green, xx = x + i * cw;
      c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(xx + 2 * u, y, cw - 8 * u, 8 * u); c.fillStyle = col; c.fillRect(xx + 2 * u, y, (cw - 8 * u) * m.h, 8 * u);
      vtxt(c, MODS[k].short, xx + 2 * u, y + 12 * u, 18, col, 'left', 600, FT);
    }); }
  y += 44 * u;
  // the power: three columns of four pips (weapons, shield, engine), the preset's name over them (ПВ-033 Б-7)
  { const names = [['w', 'ОРУЖ', VC.red], ['s', 'ЩИТ', VC.cyan], ['e', 'ДВИГ', VC.amber]], cw = pw / 4;
    vtxt(c, 'ПИТАНИЕ', x, y, 20, VC.dim, 'left', 600, FT);
    vtxt(c, PW_NAME[CMB.pw], x + pw, y, 20, CMB.pwF > .05 ? '#ffffff' : VC.ink, 'right', 700, FT);
    y += 28 * u;
    names.forEach(([k, n, col], i) => {
      const xx = x + i * (cw + 12 * u);
      for (let j = 0; j < 4; j++) { c.fillStyle = j < CMB.pip[k] ? col : 'rgba(255,255,255,.12)'; c.fillRect(xx + j * (cw / 4), y, cw / 4 - 4 * u, 12 * u); }
      vtxt(c, n, xx, y + 16 * u, 18, CMB.pip[k] ? col : VC.dim, 'left', 600, FT);
    }); }
}
// the target, right of the centre third: name, range, shield, hull, its engine; «дрейф» once it is out of action
function visTarget(c, w, h, u) {
  const t = CMB.tgt; if (!t || !pirAlive(t)) return;
  const pw = 300 * u, x = w / 2 + w / 6 + 24 * u, y0 = h * .45, d = t.pos.distanceTo(camera.position);
  vpanel(c, x - 12 * u, y0 - 10 * u, pw + 24 * u, 196 * u);
  vtxt(c, t.name, x, y0, 24, VC.red, 'left', 700, FT);
  vtxt(c, d > 1500 ? (d / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(d) + ' м', x + pw, y0 + 2 * u, 22, VC.ink, 'right', 600, FM);
  let y = y0 + 38 * u;
  const hf = t.hitF || 0, flash = col => hf > .1 ? '#ffffff' : col;
  y = vbar(c, x, y, pw, t.sh / t.sh0, flash(VC.cyan), 'ЩИТ', Math.round(t.sh));
  y = vbar(c, x, y, pw, (t.hp - t.hp0 * .2) / (t.hp0 * .8), flash(VC.amber), 'КОРПУС', Math.max(0, Math.round((t.hp - t.hp0 * .2) / (t.hp0 * .8) * 100)) + '%');
  vbar(c, x, y, pw, t.sys / t.sys0, flash(t.sys / t.sys0 < .35 ? VC.red : VC.orange), 'ДВИГАТЕЛЬ', Math.round(t.sys / t.sys0 * 100) + '%');
}
// the top: the ultimatum (a countdown ring and three pictograms with their keys), the run charge, the docking alarm
function visTop(c, w, h, u) {
  if (!(CMB.on && S.interdict)) return;
  const I = S.interdict, cx = w / 2;
  let y = h * .07;
  if (CMB.ph === 'warn') {
    const left = Math.max(0, CMB.warn - CMB.t), col = left <= 10 ? VC.red : VC.amber, r = 30 * u;
    vpanel(c, cx - 230 * u, y - 12 * u, 460 * u, 96 * u);
    c.strokeStyle = 'rgba(255,255,255,.15)'; c.lineWidth = 5 * u; c.beginPath(); c.arc(cx - 170 * u, y + r + 6 * u, r, 0, 7); c.stroke();
    c.strokeStyle = col; c.beginPath(); c.arc(cx - 170 * u, y + r + 6 * u, r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * left / CMB.warn); c.stroke();
    vtxt(c, String(Math.ceil(left)), cx - 170 * u, y + r - 8 * u, 24, col, 'center', 700, FM);
    // run: the ring; drop: a crate going down; fight: the sight. Under each, its key.
    const icons = [['ring', VC.green, 'нос'], ['drop', VC.amber, 'B B'], ['fight', VC.red, 'P']];
    icons.forEach(([k, col2, key], i) => {
      const ix = cx - 60 * u + i * 110 * u, iy = y + 22 * u, s = 20 * u;
      c.strokeStyle = c.fillStyle = col2; c.lineWidth = 3 * u; c.beginPath();
      if (k === 'ring') { c.arc(ix, iy, s * .8, 0, 7); c.stroke(); }
      else if (k === 'drop') { c.strokeRect(ix - s * .6, iy - s * .9, s * 1.2, s * .9); c.moveTo(ix, iy + s * .1); c.lineTo(ix, iy + s * .9); c.moveTo(ix - s * .4, iy + s * .5); c.lineTo(ix, iy + s * .95); c.lineTo(ix + s * .4, iy + s * .5); c.stroke(); }
      else { c.arc(ix, iy, s * .6, 0, 7); c.moveTo(ix - s, iy); c.lineTo(ix + s, iy); c.moveTo(ix, iy - s); c.lineTo(ix, iy + s); c.stroke(); }
      vtxt(c, key, ix, iy + 28 * u, 20, col2, 'center', 700, FM);
    });
    y += 100 * u;
  }
  if (I.charge > .001 || I.inCone || CMB.ph === 'fight') {
    const noT = MODS.engine.h <= 0, col = noT ? VC.red : I.inCone ? VC.green : VC.amber, bw = 360 * u;
    vpanel(c, cx - bw / 2 - 12 * u, y - 8 * u, bw + 24 * u, 52 * u);
    vtxt(c, noT ? 'КОЛЬЦО: НЕТ ТЯГИ' : I.inCone ? 'ЗАРЯД КОЛЬЦА' : 'КОЛЬЦО', cx - bw / 2, y, 20, col, 'left', 700, FT);
    if (!noT && !I.inCone) vtxt(c, Math.round(I.ang || 0) + '°', cx + bw / 2, y, 20, col, 'right', 600, FM);
    c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(cx - bw / 2, y + 28 * u, bw, 8 * u); c.fillStyle = col; c.fillRect(cx - bw / 2, y + 28 * u, bw * I.charge, 8 * u);
    y += 60 * u;
  }
  // the tug comes in to dock: a red band with the side it comes from
  const tug = PIRS[0];
  if (tug.st === 'dock' && CMB.ph === 'fight') {
    const { a } = visDir(tug.pos), on = now % .6 < .4, side = Math.cos(a) > .3 ? '→' : Math.cos(a) < -.3 ? '←' : Math.sin(a) > 0 ? '↓' : '↑';
    vpanel(c, cx - 200 * u, y - 6 * u, 400 * u, 40 * u);
    if (on) vtxt(c, side + ' БУКСИР НА СТЫКОВКУ ' + side, cx, y, 22, VC.red, 'center', 700, FT);
  }
}
// the radio: one band low in the frame, who in amber, the line in white; one line, cut with … if it is too long
function visRadio(c, w, h, u) {
  const m = COMMS.cur; if (!m) return;
  const y = h * .80, maxW = Math.min(w * .5, 960 * u), who = (WHO[m.who] || '').toUpperCase() + ': ';
  c.font = '700 ' + vf(22) + 'px ' + FT; const ww = c.measureText(who).width;
  c.font = '500 ' + vf(22) + 'px ' + FT; let s = m.text;
  while (s.length > 8 && ww + c.measureText(s).width > maxW) s = s.slice(0, -2);
  if (s !== m.text) s = s.replace(/\s*\S*$/, '') + '…';
  const tw = ww + c.measureText(s).width, x0 = w / 2 - tw / 2;
  vpanel(c, x0 - 14 * u, y - 7 * u, tw + 28 * u, vf(22) + 14 * u);
  c.fillStyle = VC.amber; c.font = '700 ' + vf(22) + 'px ' + FT; c.textBaseline = 'top'; c.fillText(who, x0, y);
  c.fillStyle = VC.ink; c.font = '500 ' + vf(22) + 'px ' + FT; c.fillText(s, x0 + ww, y);
}
// the outcome: one line high in the frame, above the centre third
function visBanner(c) {
  if (CMB.bigT <= 0 || !CMB.big) return;
  const u = VIS.u, y = VIS.h * .2;
  c.font = '700 ' + vf(24) + 'px ' + FT; const tw = c.measureText(CMB.big).width;
  vpanel(c, VIS.w / 2 - tw / 2 - 18 * u, y - 10 * u, tw + 36 * u, vf(24) + 20 * u);
  vtxt(c, CMB.big, VIS.w / 2, y, 24, '#F3F1EC', 'center', 700, FT);
}
function visorTick(dt) {
  const on = P.mode === 'seat' && !S.clamped && S.power && (CMB.on || CMB.armed || CMB.bigT > 0);
  if (on !== VIS.on) { VIS.on = on; if (VIS.c) { VIS.c.hidden = !on; if (!on) VIS.g.clearRect(0, 0, VIS.c.width, VIS.c.height); } }
  for (const f in CMB.face) CMB.face[f] = Math.max(0, CMB.face[f] - dt * 2.5);
  CMB.pwF = Math.max(0, CMB.pwF - dt * 2);
  for (const p of PIRS) p.hitF = Math.max(0, (p.hitF || 0) - dt * 5);
  if (CMB.arcs.length && now - CMB.arcs[0].t > 1.3) CMB.arcs.shift();
  if (!on) return;
  if (TEST || !VIS.g) { drawVisor(stubCtx, 1920, 1080); return; }
  const r = Math.min(window.devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight;
  if (VIS.c.width !== Math.round(W * r) || VIS.c.height !== Math.round(H * r)) { VIS.c.width = Math.round(W * r); VIS.c.height = Math.round(H * r); }
  VIS.g.setTransform(r, 0, 0, r, 0, 0);
  drawVisor(VIS.g, W, H);
}

// ---------- the head: the turn rate leans it; hits shake the cockpit, not the view ----------
// Star Wars: Squadrons shakes the cockpit and never the camera (ПВ-033 Б-3): the shake here is a small move of the eye
// inside the cabin, with no turn, so the frame and the panels jolt and the stars, the target and the sight stay put.
function cmbHead(dt) {
  if (P.mode !== 'seat' || (!CMB.on && CMB.trauma <= 0)) return;
  const tr = CMB.trauma * CMB.trauma;
  if (tr > 0) camera.position.add(_d.set((Math.random() - .5) * tr * .05, (Math.random() - .5) * tr * .04, (Math.random() - .5) * tr * .03).applyQuaternion(SHIP.quaternion));
  if (CMB.on && flying()) camera.rotateZ(clamp(SH.ang.y * .05, -.05, .05)).rotateX(clamp(-SH.ang.x * .025, -.03, .03));
}

// ---------- sound: built from the slice's own tone/burst, panned to where it comes from ----------
function cmbSfx(n, pos) {
  if (!A.ctx) return;
  if (pos) { A.dst = mkPan(A.ctx, pos); A.dst.connect(A.bus); }
  try {
    if (n === 'pew') { tone(980, 260, .09, 'square', .035); burst(.06, 3200, .05, 'highpass'); }
    else if (n === 'foe') { tone(520, 140, .16, 'sawtooth', .05); burst(.1, 1600, .07, 'bandpass', 0, 2); }
    else if (n === 'shieldHit') { tone(1500, 600, .2, 'sine', .08); burst(.15, 5000, .08, 'highpass'); }
    else if (n === 'hullHit') { tone(90, 34, .5, 'sine', .5); burst(.3, 500, .35, 'lowpass'); }
    else if (n === 'boom') { tone(70, 25, 1.4, 'sine', .7); burst(1.2, 300, .5, 'lowpass'); }
    else if (n === 'alarm') { tone(880, 660, .18, 'square', .05); tone(880, 660, .18, 'square', .05, .25); }
    else if (n === 'hot') { tone(300, 300, .35, 'square', .05); }
    // our bolt landed: a glassy ping on a shield, a metal knock on the hull, a crackle on a system, a two-note confirm when
    // the target is out of action (four kinds, after Star Citizen 4.9's layered hit sounds, ПВ-033 Б-2)
    else if (n === 'tgtSh') { tone(2100, 1500, .07, 'sine', .05); burst(.05, 6000, .03, 'highpass'); }
    else if (n === 'tgtHull') { tone(260, 140, .08, 'square', .045); burst(.07, 1400, .07, 'bandpass', 0, 3); }
    else if (n === 'tgtSys') { burst(.2, 2600, .09, 'bandpass', 0, 4); tone(700, 180, .16, 'sawtooth', .04); }
    else if (n === 'tgtKill') { tone(660, 660, .12, 'square', .05); tone(990, 990, .25, 'square', .05, .12); }
    // the power presets: guns a rising pair, shield a soft sweep up, engine a low double pulse, balance one even tone
    else if (n === 'pwW') { tone(500, 900, .08, 'square', .04); tone(900, 1300, .1, 'square', .04, .09); }
    else if (n === 'pwS') { tone(400, 1600, .3, 'sine', .06); }
    else if (n === 'pwE') { tone(90, 140, .14, 'sawtooth', .07); tone(90, 160, .14, 'sawtooth', .07, .16); }
    else if (n === 'pwB') { tone(700, 700, .14, 'sine', .05); }
    else if (n === 'dock') { tone(440, 440, .25, 'square', .05); tone(330, 330, .25, 'square', .05, .3); }
  } finally { A.dst = null; }
}

// ---------- the encounter ----------
// called from startInterdict (06-flow) with S.interdict set up: the ring, its direction, the charge
function cmbStart() {
  Object.assign(CMB, { on: true, ph: 'warn', t: 0, choice: '', heat: 0, hot: false, fcd: 0, shield: 100 * MODS.shield.h, sinceHit: 99, trauma: .6, hitF: 0, shF: 0, tgt: null, outcome: '', overT: 0, said: {}, dropArm: false, resumed: false, lead: false });
  const F = _a.copy(S.interdict.dir), R = _b.copy(S.interdict.right), U = _c.copy(R).cross(F).normalize();
  for (const p of PIRS) {
    p.hp = p.hp0; p.st = 'arrive'; p.t = 0; p.cdT = 1 + Math.random(); p.shot = 0; p.g.visible = true;
    p.pos.copy(SHIP.position).addScaledVector(R, p.from[0]).addScaledVector(U, p.from[1]).addScaledVector(F, -p.from[2]);
    p.fwd.copy(SHIP.position).sub(p.pos).normalize(); p.vel.copy(SH.vel); p.spin.set(0, 0, 0);
    for (const e of p.eng) e.visible = true;
    pirOrient(p);
  }
  CMB.tgt = PIRS[1];
  CMB.arcs.length = 0; CMB.cracks.length = 0; CMB.hm.k = '';
  for (const p of PIRS) { p.sh = p.sh0; p.sys = p.sys0; p.shT = 9; p.hitF = 0; }
  radio('pirB', 'К-12, слушай сюда. Глушилка наша, сектор наш. Сбрось груз и лети куда летел. Тридцать секунд.', 'fight');
  later(3, () => { if (CMB.on && CMB.ph !== 'over') radio('self', 'Нас выдернули из коридора. Три метки на радаре. Сокол остался у границы патруля.', 'fight'); });
  later(6.5, () => { if (CMB.on && CMB.ph === 'warn') say('Бежать: нос на зелёное кольцо · Сброс: B дважды · Бой: P или ЛКМ'); });
  play('warn');
}
// the fight starts: the player armed, fired, ran, or the time ran out
function cmbFight(why) {
  if (!CMB.on || CMB.ph !== 'warn') return;
  CMB.ph = 'fight'; CMB.choice = why; CMB.fight0 = CMB.t;
  for (const p of PIRS) if (pirAlive(p) && p.st !== 'disabled') { p.st = 'attack'; p.t = 0; p.cdT = .6 + Math.random() * .8; }
  if (why === 'run') radio('pirB', 'Бежит! Шнырь, Ржавый, режьте ему движки. Груз не трогать!', 'fight');
  else if (why === 'arm') radio('pirS', 'Боцман, у него стволы! Он греет орудия!', 'fight');
  else if (why === 'shot') radio('pirR', 'Он стреляет! Ну всё, К-12, сам напросился.', 'fight');
  else radio('pirB', 'Время вышло. Режьте ему движки, груз не трогать!', 'fight');
  if (why !== 'arm' && !CMB.armed) later(2.5, () => { if (CMB.on && CMB.ph === 'fight' && !CMB.armed) say('Оружие на предохранителе: P или ЛКМ'); });
  play('warn');
}
function cmbDrop() {
  if (!CMB.on || CMB.ph === 'over') return;
  const p = PAL.filter(q => q.where === 'hold').pop();
  if (!p) { play('deny'); return say('В трюме нечего сбрасывать'); }
  CMB.dropArm = false;
  SHIP.updateMatrixWorld(); scene.attach(p.g); p.where = 'dropped'; p.slot = -1;
  CMB.drop = { p, v: V(0, -1.5, 9).applyQuaternion(SHIP.quaternion).add(SH.vel), spin: V(.2, .3, .1) };
  play('clamp'); SHAKE = Math.max(SHAKE, .6);
  WEAR.push({ t: now, mod: 'cargo', dmg: 0, h: 1, src: 'сброс: ' + p.cs.map(c => c.id).join(', ') });
  radio('self', 'Платформа ' + p.cs.map(c => c.id).join(' и ') + ' за бортом.');
  radio('pirB', 'Вот и умница. Забираем. Свободен, К-12.');
  const tug = PIRS[0];
  for (const q of PIRS) if (q.st !== 'disabled' && pirAlive(q)) { q.st = q === tug ? 'collect' : 'leave'; q.t = 0; }
  cmbEnd('dropped');
}
// the outcome: set once, a line on the visor and in the log, then the corridor comes back
function cmbEnd(outcome) {
  if (CMB.ph === 'over') return;
  CMB.ph = 'over'; CMB.outcome = outcome; CMB.overT = 0; FIRE.down = FIRE.down && !!CMB.sim;
  COMMS.q = COMMS.q.filter(m => m.ctx !== 'fight');
  const drift = PIRS.find(p => p.st === 'disabled');
  S.combatResult = { outcome, t: now, trip: S.trip, drift: drift ? drift.name : null, driftAt: drift ? drift.pos.clone() : null, wear: WEAR.length, next: outcome === 'win' ? 'wave3:boarding-attack' : outcome === 'lose' || outcome === 'repelled' ? 'wave3:boarding-defense' : null };
  const lines = {
    win: drift ? 'Пират ' + drift.name + ' без хода, дрейфует. Остальные ушли.' : 'Пираты ушли.',
    lose: 'Двигатель выбит. Пираты были на борту и ушли с частью груза.',
    repelled: 'Абордаж отбит. Пираты на шлюзе больше не опасны.',
    fled: 'Ушли от пиратов. Коридор держит.',
    dropped: 'Платформу отдали. Пираты отпустили.',
  };
  CMB.big = lines[outcome]; CMB.bigT = 6;
  if (outcome !== 'lose') { say(lines[outcome]); radio('self', lines[outcome]); }   // after a boarding lost, 06l says what was taken
  cmbBoardingHook(S.combatResult);
  play(outcome === 'win' || outcome === 'fled' ? 'chime' : 'warn');
}
// Wave 3 (06l): the hook hands the outcome to the boarding: 'win' offers to dock to «Жадный», 'lose' is already a boarding.
function cmbBoardingHook(res) { bdOnOutcome(res); }
// a few seconds after the outcome the corridor drive spools again (06-flow's escape(), refactored)
function cmbResume() {
  if (CMB.resumed) return; CMB.resumed = true;
  const C = S.cor; S.interdict = null; S.intDone[S.trip] = true; ESC.visible = false;
  CMB.on = false; CMB.ph = ''; FIRE.down = false;
  if (MODS.engine.h <= 0) { MODS.engine.h = .3; WEAR.push({ t: now, mod: 'engine', dmg: 0, h: .3, src: 'аварийный перезапуск' }); radio('self', 'Маршевый на аварийном запуске: тридцать процентов тяги.'); }
  if (!C) return;
  const dir = C.b.clone().sub(SHIP.position).normalize(), rest = C.b.distanceTo(SHIP.position), tot = C.b.distanceTo(DROP_PORT.equals(C.b) ? BEACON_HUB : BEACON_PORT);
  S.cor = { ph: 'spool', t: 0, spool0: 2, a: SHIP.position.clone(), b: C.b, dir, u: 0, dur: Math.max(6, 24 * rest / tot), plan: false, q0: SHIP.quaternion.clone() };
  play('jump');
  later(9, () => { if (!CMB.on) for (const p of PIRS) { p.st = 'gone'; p.g.visible = false; } });
}

// ---------- damage to the freighter: the shield first, then a module in the zone that was hit ----------
function cmbHitShip(dmg, zi, src, at) {
  CMB.sinceHit = 0; CMB.hits++;
  // where it came from: the shooter (or the bolt) seen from the eye gives the arc around the sight; the hit point in the
  // ship's frame gives the shield face; the sound comes from that side
  const from = src && src.pos ? src.pos : at;
  if (from) {
    const { a } = visDir(from), sh = CMB.shield > 0; CMB.arcs.push({ a, t: now, sh }); if (CMB.arcs.length > 8) CMB.arcs.shift();
    if (at) { const l = SHIP.worldToLocal(_c.copy(at)); CMB.face[Math.abs(l.x) * 2.2 > Math.abs(l.z + 2) ? (l.x > 0 ? 'r' : 'l') : (l.z < -2 ? 'f' : 'b')] = 1; }
    if (!sh && CMB.hull < 60) CMB.cracks.push({ a, r: .18 + Math.random() * .22, s: CMB.cracks.length + 1 }); if (CMB.cracks.length > 9) CMB.cracks.shift();
  }
  if (CMB.shield > 0) {
    CMB.shield = Math.max(0, CMB.shield - dmg * 1.6); CMB.shF = 1; CMB.trauma = Math.min(1, CMB.trauma + .12);
    cmbSfx('shieldHit', at);
    if (CMB.shield <= 0 && !CMB.said.shDown) { CMB.said.shDown = 1; say('Щит упал'); }
    return;
  }
  CMB.trauma = Math.min(1, CMB.trauma + .3); CMB.hitF = 1; SHAKE = Math.max(SHAKE, .5);
  CMB.hull = Math.max(8, CMB.hull - dmg * .6);
  const z = ZONES[zi]; let r = Math.random(), mk = z.mods[z.mods.length - 1][0];
  for (const [k, w] of z.mods) { if (r < w) { mk = k; break; } r -= w; }
  if (mk === 'gun') mk = Math.random() < .5 ? 'gunL' : 'gunR';
  const m = MODS[mk], was = m.h;
  m.h = Math.max(0, m.h - dmg / m.hp);
  WEAR.push({ t: now, mod: mk, dmg, h: +m.h.toFixed(3), src: src ? src.name : '' });
  cmbSfx('hullHit', at);
  if (was > 0 && m.h <= 0) {
    say(m.name + ': выбит');
    if (mk === 'engine') { radio('self', 'Маршевый встал! Тяги нет, коридор не заряжается.'); radio('pirB', 'Готов. Подхожу к шлюзу. Не дёргайся, К-12.', 'fight'); }
  } else if (was >= .5 && m.h < .5) say(m.name + ': ' + Math.round(m.h * 100) + ' %');
  if (mk === 'shield' && m.h <= 0) CMB.shield = 0;
}

// ---------- the pirates' brains (Misha's drone loop, with a purpose: the engine, not the pilot) ----------
function pirOrient(p) { _m4.lookAt(p.fwd, _zero, _up); p.g.quaternion.setFromRotationMatrix(_m4); }
function pirSteer(p, aim, speed, dt) {
  _a.copy(aim).sub(p.pos); const L = _a.length(); if (L < 1e-3) return;
  _a.divideScalar(L);
  const ang = p.fwd.angleTo(_a);
  if (ang > 1e-4) { p.fwd.lerp(_a, Math.min(1, p.turn * dt / ang)).normalize(); }
  _b.copy(p.fwd).multiplyScalar(ang > 1 ? speed * .5 : speed);   // throttle back in a hard turn: tighter turns, the fight stays close
  p.vel.lerp(_b, 1 - Math.exp(-dt * 1.6));
}
function pirFire(p, dt) {
  p.cdT -= dt; if (p.cdT > 0) return;
  // lead on the engine block
  SHIP.localToWorld(_c.copy(ENGINE_PT));
  leadPoint(p.pos, p.vel, _c, SH.vel, FOE_BOLT_V, p.aimP);
  _a.copy(p.aimP).sub(p.pos); const d = _a.length(); _a.divideScalar(d);
  if (p.fwd.angleTo(_a) > .07 || d > 800) { p.cdT = .05; return; }
  _b.copy(p.pos).addScaledVector(p.fwd, p.r * .9);
  boltAdd(BOLTS.theirs, _b, _d.copy(_a).multiplyScalar(FOE_BOLT_V).add(p.vel), 2.2, p.dmg, p);
  cmbSfx('foe', p.pos);
  p.shot++; p.cdT = p.shot % p.burst === 0 ? p.cd + 1.1 + Math.random() * .6 : p.cd;
}
function pirTick(p, dt) {
  if (bdPirTick(p, dt)) return;
  p.t += dt;
  const ship = SHIP.position, F = _e;
  if (p.st === 'arrive' || p.st === 'hold') {
    // keep station around the freighter while the ultimatum runs
    const I = S.interdict;
    if (I) {
      const U = _f.copy(I.right).cross(I.dir).normalize();
      _c.copy(ship).addScaledVector(I.right, p.hold[0]).addScaledVector(U, p.hold[1]).addScaledVector(I.dir, -p.hold[2]);
      const d = _c.distanceTo(p.pos);
      _a.copy(_c).sub(p.pos);
      p.vel.lerp(_b.copy(_a).multiplyScalar(d > 300 ? .5 : .9).add(SH.vel).clampLength(0, p.sp * 1.4), 1 - Math.exp(-dt * 1.2));
      p.fwd.lerp(_a.copy(ship).sub(p.pos).normalize(), 1 - Math.exp(-dt * 1.5)).normalize();
      if (d < 80) p.st = 'hold';
    }
  } else if (p.st === 'attack' || p.st === 'break') {
    if ((p.jitT -= dt) <= 0) { p.jitT = 1.2; p.jit.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(80); }
    // past 650 m a fighter burns its boost to close in: the fight stays at 200-600 m, where a pirate reads as a ship (ПВ-033 Б-4)
    const far = p.pos.distanceTo(ship), speed = Math.max(p.sp, SH.vel.length() + 60) * (far > 650 && p.id !== 'tug' ? 1.45 : 1);
    SHIP.localToWorld(_c.copy(ENGINE_PT));
    if (p.st === 'attack') {
      if (p.id === 'tug') {      // the tug stands off behind the freighter and fires slow, heavy bolts at the engine
        _d.copy(_c).addScaledVector(F.set(0, 0, 1).applyQuaternion(SHIP.quaternion), 420).add(p.jit);
        if (p.pos.distanceTo(_d) > 120) pirSteer(p, _d, speed, dt);
        else { p.vel.lerp(SH.vel, 1 - Math.exp(-dt * 2)); p.fwd.lerp(_a.copy(_c).sub(p.pos).normalize(), Math.min(1, p.turn * dt * 2)).normalize(); }
      } else {
        // steer for where the engine will be when we get there (pursuit), aim the guns with the bolt lead (pirFire)
        const dd = p.pos.distanceTo(_c);
        _d.copy(_c).addScaledVector(SH.vel, Math.min(3, dd / (speed + 1)) * .7).add(dd > 1500 ? _zero : p.jit);
        pirSteer(p, _d, speed, dt);
        // jinking: a sideways weave the lead cannot know about (a pilot, not a drone)
        _a.set(0, 1, 0).cross(p.fwd).normalize(); p.vel.addScaledVector(_a, Math.sin(p.t * 2.3 + p.r * 7) * 140 * dt);
        if (p.pos.distanceTo(ship) < 170) { p.st = 'break'; p.t = 0; p.brk = (p.brk || V()).copy(p.fwd).add(_a.set(Math.random() - .5, Math.random() * .6, Math.random() - .5).multiplyScalar(1.6)).normalize(); }
      }
      pirFire(p, dt);
    } else {
      _d.copy(p.pos).addScaledVector(p.brk, 600);
      pirSteer(p, _d, speed * 1.1, dt);
      if (p.t > 1.6 || p.pos.distanceTo(ship) > 600) { p.st = 'attack'; p.t = 0; }
    }
    if (p.id === 'tug' && MODS.engine.h <= 0 && CMB.ph === 'fight') {
      p.st = 'dock'; p.t = 0;
      // the most dangerous moment gets its own alarm, from the tug's side (ПВ-033 Б-4)
      cmbSfx('dock', p.pos); later(.7, () => { if (p.st === 'dock') cmbSfx('dock', p.pos); });
      say('Буксир заходит на стыковку к шлюзу');
    }
  } else if (p.st === 'dock') {
    // the engine is out: the tug comes alongside the airlock (behind the cabin, on the left)
    SHIP.localToWorld(_c.set(-12, 4, -6));
    const d = p.pos.distanceTo(_c);
    _a.copy(_c).sub(p.pos);
    p.vel.lerp(_b.copy(_a).multiplyScalar(d > 200 ? .6 : .9).clampLength(0, 160).add(SH.vel), 1 - Math.exp(-dt * 1.4));
    p.fwd.lerp(_a.normalize(), Math.min(1, dt)).normalize();
    if (d < 50 && CMB.ph === 'fight') cmbLose();
  } else if (p.st === 'collect') {
    const D = CMB.drop;
    if (D && D.p.g.parent) {
      const at = D.p.g.position, d = p.pos.distanceTo(at);
      _a.copy(at).sub(p.pos);
      p.vel.lerp(_b.copy(_a).multiplyScalar(.8).clampLength(0, 150).add(D.v), 1 - Math.exp(-dt * 1.2));
      p.fwd.lerp(_a.normalize(), Math.min(1, dt)).normalize();
      if (d < 22 || p.t > 25) { scene.remove(D.p.g); D.p.where = 'pirates'; p.st = 'leave'; p.t = 0; blastAt(at, 6, .5, 0x9ad8ff); }
    } else { p.st = 'leave'; p.t = 0; }
  } else if (p.st === 'leave') {
    _a.copy(p.pos).sub(ship).normalize();
    p.fwd.lerp(_a, Math.min(1, dt * .8)).normalize(); p.vel.lerp(_b.copy(p.fwd).multiplyScalar(320), 1 - Math.exp(-dt * .8));
    if (p.t > 14) { p.st = 'gone'; p.g.visible = false; }
  } else if (p.st === 'disabled') {
    p.vel.multiplyScalar(Math.exp(-dt * .05));
    p.g.rotateX(p.spin.x * dt).rotateY(p.spin.y * dt).rotateZ(p.spin.z * dt);
    if (Math.random() < dt * 2.5) blastAt(_a.copy(p.pos).add(_b.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(p.r * 1.4)), 2.2, .25, 0xffd27a);
  }
  p.pos.addScaledVector(p.vel, dt);
  if (p.st !== 'disabled') pirOrient(p);
  // the shield comes back three seconds after the last hit
  if ((p.shT += dt) > 3 && p.sh < p.sh0 && p.st !== 'disabled') p.sh = Math.min(p.sh0, p.sh + (p.id === 'tug' ? 10 : 8) * dt);
  pirLights(p);
}
// engine glow and navigation lights never shrink under a few pixels: at 800 m a pirate still reads as a ship with lights
// (ПВ-033 Б-4: on 500 m a pirate was a 6x5 px smudge). Size in metres = max(own size, range x angle for N px).
function pirLights(p) {
  const d = p.pos.distanceTo(camera.position), px = .0105 * d;   // ~9 px on a 1080 px frame at 62° vertical
  const eOn = p.st !== 'disabled' && p.st !== 'gone';
  for (const e of p.eng) { e.visible = eOn; if (eOn) { const k = Math.max((p.id === 'tug' ? 4.5 : 4), px * 1.2) * (.8 + .4 * Math.random()); e.scale.set(k, k, 1); } }
  for (const [i, l] of p.nav.entries()) { l.visible = eOn; if (eOn) { const k = Math.max(1.2, px * (i === 2 ? .6 : .8)) * (i < 2 ? 1 : (now % 1.2 < .15 ? 1.3 : .7)); l.scale.set(k, k, 1); } }
  const bk = Math.max(1.1, px); p.bea.scale.set(bk, bk, 1);
}
// our bolt lands on a pirate: its shield first; then the hull, or its engine when the bolt comes in at the tail third;
// out of action when the hull is down to a fifth or the engine is dead. Each kind has its marker and its sound (06j visor).
function pirHit(p, dmg, at) {
  if (p.st === 'disabled') { blastAt(at, 2, .2, 0xffd27a); return; }
  let k;
  p.shT = 0; p.hitF = 1;
  if (p.sh > 0) {
    p.sh = Math.max(0, p.sh - dmg * 1.2); k = 'shield';
    blastAt(at, p.r * .9, .18, 0x7fe9ff);   // the bubble flashes where the bolt touched it
  } else {
    const l = p.g.worldToLocal(_c.copy(at));
    if (l.z < -p.r * .3) { p.sys = Math.max(0, p.sys - dmg * 1.3); p.hp -= dmg * .5; k = 'sys'; blastAt(at, 4.2, .3, 0xffd27a); }
    else { p.hp -= dmg; k = 'hull'; blastAt(at, 3.2, .22, 0xffb070); }
  }
  if (p.hp <= p.hp0 * .2 || p.sys <= 0) { p.hp = Math.max(p.hp, 1); k = 'kill'; pirDisable(p); }
  else if (CMB.ph === 'warn') cmbFight('shot');
  cmbHitMark(k);
}
function cmbHitMark(k) {
  const rank = { shield: 0, hull: 1, sys: 2, kill: 3 };
  if (CMB.hm.k && now - CMB.hm.t < .12 && rank[CMB.hm.k] > rank[k]) return;   // a kill or a system hit is not overdrawn at once
  CMB.hm.k = k; CMB.hm.t = now;
  if (k === 'kill' || now - CMB.hmSnd > .06) { CMB.hmSnd = now; cmbSfx({ shield: 'tgtSh', hull: 'tgtHull', sys: 'tgtSys', kill: 'tgtKill' }[k]); }
}
function pirDisable(p) {
  p.st = 'disabled'; p.t = 0; p.hp = Math.max(1, p.hp);
  p.spin.set((Math.random() - .5) * .5, (Math.random() - .5) * .4, (Math.random() - .5) * .7);
  p.vel.multiplyScalar(.35);
  blastAt(p.pos, 26, .9, 0xffa040); cmbSfx('boom', p.pos); CMB.trauma = Math.min(1, CMB.trauma + .25);
  WEAR.push({ t: now, mod: 'enemy', dmg: 0, h: 0, src: p.name + ': без хода' });
  if (CMB.tgt === p) CMB.tgt = null;
  radio(p.who, p.id === 'tug' ? 'Двигатели встали! Глушилка легла! Вытаскивайте!' : 'Движок встал! Боцман, я дрейфую!');
  if (CMB.ph === 'fight' || CMB.ph === 'warn') {
    if (p.id === 'tug') radio('pirS', 'Боцман встал! Уходим, сам выберется.'); else radio('pirB', 'Уходим! Бросай его, живой останется.');
    for (const q of PIRS) if (q !== p && pirAlive(q) && q.st !== 'disabled') { q.st = 'leave'; q.t = 0; }
    cmbEnd('win');
  }
}
function cmbLose() {
  // wave 3: the tug clamps on the airlock and the boarding defence starts (06l bdDefense); the outcome is set when it ends
  play('clamp'); SHAKE = Math.max(SHAKE, 1);
  bdDefense();
}

// ---------- the player's guns ----------
function cmbTarget(next) {
  const live = PIRS.filter(p => pirAlive(p) && p.st !== 'disabled' && p.g.visible && !bdOwns(p));
  if (!live.length) { CMB.tgt = null; return; }
  if (next) { const i = live.indexOf(CMB.tgt); CMB.tgt = live[(i + 1) % live.length]; play('click'); return; }
  if (CMB.tgt && live.includes(CMB.tgt)) return;
  let best = null, bd = 1e9; const f = fwd();
  for (const p of live) { _a.copy(p.pos).sub(SHIP.position); const d = _a.length() * (1 + 2 * f.angleTo(_a.normalize())); if (d < bd) { bd = d; best = p; } }
  CMB.tgt = best;
}
const CMB_LEAD = V();
CMB.leadP = CMB_LEAD;
// the gimbal: inside this angle of the sight the guns swing onto the lead; the swing costs 15 % of the damage (Elite's
// gimballed guns pay 23 %, ПВ-033 Б-5). The circle is drawn round the sight on the visor.
const CMB_GIMBAL = .05, GIMBAL_K = .85;
// the safety from the keyboard: P (Star Citizen's arm key); also the first press of the trigger in an interception
function cmbArmKey() {
  if (!S.power) { play('deny'); return say('Борт обесточен'); }
  if (CMB.armed) { CMB.armed = false; CMB.guard = false; play('switch'); return say('Оружие на предохранителе'); }
  CMB.guard = true; CMB.armed = true; play('guard'); later(.08, () => play('switch'));
  CMB.fcd = Math.max(CMB.fcd, .25);   // the lever's travel: the first bolt a quarter second later
  if (CMB.on && CMB.ph === 'warn') cmbFight('arm');
}
function cmbGuns(dt) {
  CMB.fcd -= dt;
  CMB.heat = Math.max(0, CMB.heat - dt * .33);
  if (CMB.hot && CMB.heat < .35) CMB.hot = false;
  const t = CMB.tgt; CMB.lead = false; CMB.onBore = false;
  const f = _c.copy(fwd());
  boreAt(BORE);
  if (t && t.st !== 'disabled' && pirAlive(t)) {
    SHIP.localToWorld(_b.set(0, 1.5, -17.05));
    leadPoint(_b, SH.vel, t.pos, t.vel, BOLT_V, CMB_LEAD); CMB.lead = true;
    CMB.leadAng = _e.copy(BORE).sub(_b).normalize().angleTo(_a.copy(CMB_LEAD).sub(_b).normalize()); CMB.onBore = CMB.leadAng < CMB_GIMBAL;
  }
  // the trigger on safety in an interception arms the guns (the ship's master arm, as in Star Citizen's SCM); elsewhere no
  if (FIRE.down && !CMB.armed && CMB.on && CMB.ph !== 'over' && !CMB.sim) cmbArmKey();
  else if (FIRE.down && !CMB.armed && CMB.on && (!CMB.said.safeT || now - CMB.said.safeT > 3)) { CMB.said.safeT = now; play('deny'); say('Оружие на предохранителе: P'); }
  if (!(FIRE.down && CMB.armed && flying() && S.power) || CMB.fcd > 0) return;
  if (CMB.pip.w <= 0) { if (!CMB.said.pwT || now - CMB.said.pwT > 2) { CMB.said.pwT = now; play('deny'); say('Оружие без питания: 1 или 4 (баланс)'); } return; }
  if (CMB.hot) { if (!CMB.said.hotT || now - CMB.said.hotT > 2) { CMB.said.hotT = now; cmbSfx('hot'); } return; }
  const guns = [MODS.gunL.h > 0, MODS.gunR.h > 0];
  if (!guns[0] && !guns[1]) { if (!CMB.said.noGun) { CMB.said.noGun = 1; say('Оба орудия выбиты'); } return; }
  let i = CMB.gun = (CMB.gun + 1) % 2; if (!guns[i]) i = CMB.gun = 1 - i;
  SHIP.localToWorld(_d.copy(MUZ[i]));
  // the gimbal swings the bolt onto the lead inside its circle; otherwise each gun fires at the convergence point, so both
  // bolts meet where the cross is drawn
  const dir = CMB.onBore ? _a.copy(CMB_LEAD).sub(_d).normalize() : _a.copy(BORE).sub(_d).normalize();
  const wp = CMB.pip.w;
  boltAdd(BOLTS.ours, _d, _b.copy(dir).multiplyScalar(BOLT_V).add(SH.vel), 1.6, PIP_W.dmg[wp] * (CMB.onBore ? GIMBAL_K : 1), null);
  GUNS[i].k = 1; CMB.shots++;
  CMB.fcd = PIP_W.cd[wp];
  CMB.heat += PIP_W.heat[wp];
  if (CMB.heat >= 1) { CMB.heat = 1; CMB.hot = true; say('Перегрев орудий'); }
  cmbSfx('pew');
  if (CMB.on && CMB.ph === 'warn') cmbFight('shot');
}
function boltsTick(dt) {
  for (const key of ['ours', 'theirs']) {
    const B = BOLTS[key], P2 = B.pool; let n = B.n;
    for (let i = 0; i < n; i++) {
      const b = P2[i];
      b.o.copy(b.p); b.p.addScaledVector(b.v, dt); b.life -= dt;
      let hit = false;
      if (key === 'ours') {
        for (const p of PIRS) {
          if (!pirAlive(p) || !p.g.visible) continue;
          if (segDist(b.o, b.p, p.pos) < p.r) { pirHit(p, b.dmg, _f.copy(b.o).lerp(b.p, .5)); CMB.landed = (CMB.landed || 0) + 1; hit = true; break; }
        }
      } else {
        for (let z = 0; z < ZONES.length; z++) {
          if (segDist(b.o, b.p, ZW[z]) < ZONES[z].r + (CMB.shield > 0 ? 2.5 : 0)) { cmbHitShip(b.dmg, z, b.src, b.p); blastAt(b.p, CMB.shield > 0 ? 5 : 3.5, .25, CMB.shield > 0 ? 0x7fe9ff : 0xffa060); hit = true; break; }
        }
      }
      if (hit || b.life <= 0) {       // swap with the last live bolt
        const last = P2[--n]; P2[i] = last; P2[n] = b; i--;
      }
    }
    B.n = n;
    const im = B.im; im.count = n;
    for (let i = 0; i < n; i++) {
      const b = P2[i];
      _a.copy(b.v).normalize(); _q.setFromUnitVectors(Z1, _a);
      _s.set(1, 1, B.len); _m4.compose(b.p, _q, _s); im.setMatrixAt(i, _m4);
    }
    if (n) im.instanceMatrix.needsUpdate = true;
  }
}

// ---------- per tick, from tick() in 07-hud ----------
function combatFrame(dt) {
  wpTick(dt);
  for (const [i, gn] of GUNS.entries()) { gn.k = Math.max(0, gn.k - dt * 14); gn.fl.visible = gn.k > .05; if (gn.fl.visible) { const s = .2 + gn.k * 2.2; gn.fl.scale.set(s, s, 1); } }
  for (const b of BLAST) if (b.s.visible) { b.t += dt; const u = b.t / b.dur; if (u >= 1) b.s.visible = false; else { const s = b.size * (.5 + u); b.s.scale.set(s, s, 1); b.s.material.opacity = 1 - u; } }
  CMB.trauma = Math.max(0, CMB.trauma - dt * .9); CMB.hitF = Math.max(0, CMB.hitF - dt * 2.2); CMB.shF = Math.max(0, CMB.shF - dt * 3);
  CMB.bigT = Math.max(0, CMB.bigT - dt);
  if (CMB.dropArm && now - CMB.dropT > 4) CMB.dropArm = false;
  if (CMB.drop && CMB.drop.p.g.parent === scene) { const D = CMB.drop; D.p.g.position.addScaledVector(D.v, dt); D.p.g.rotateX(D.spin.x * dt).rotateY(D.spin.y * dt); }
  const any = CMB.on || PIRS.some(p => p.st !== 'off' && p.st !== 'gone') || BOLTS.ours.n || BOLTS.theirs.n;
  if (any) {
    if (CMB.sim) cmbPilot(dt);
    SHIP.updateMatrixWorld();
    for (let z = 0; z < ZONES.length; z++) SHIP.localToWorld(ZW[z].copy(ZONES[z].p));
    if (CMB.on) cmbTick(dt);
    for (const p of PIRS) if (pirAlive(p)) pirTick(p, dt);
    cmbTarget(false);
    cmbGuns(dt);
    boltsTick(dt);
  } else if (CMB.armed) { cmbGuns(dt); boltsTick(dt); }
  boardFrame(dt);
  BUBBLE.visible = CMB.on && CMB.shield > 0 && (CMB.shF > .01);
  if (BUBBLE.visible) BUBBLE.material.opacity = CMB.shF * .16;
  visorTick(dt);
}
function cmbTick(dt) {
  CMB.t += dt; CMB.sinceHit += dt;
  // the shield comes back after a pause, faster on shield power, never above what its generator can hold
  const cap = 100 * MODS.shield.h, rate = PIP_S.rate[CMB.pip.s], wait = PIP_S.wait[CMB.pip.s];
  if (CMB.sinceHit > wait && CMB.shield < cap) CMB.shield = Math.min(cap, CMB.shield + rate * MODS.shield.h * dt);
  if (CMB.shield > cap) CMB.shield = cap;
  if (CMB.hull < 35 && (CMB.alarm -= dt) <= 0) { CMB.alarm = 1.4; cmbSfx('alarm'); }
  if (CMB.ph === 'warn') {
    const left = CMB.warn - CMB.t;
    if (left <= 10 && !CMB.said.ten) { CMB.said.ten = 1; radio('pirB', 'Десять секунд, К-12. Потом режем движки.', 'fight'); play('lock'); }
    if (S.interdict && S.interdict.charge > .08) cmbFight('run');
    else if (left <= 0) cmbFight('time');
  } else if (CMB.ph === 'fight') {
    if (CMB.t - CMB.fight0 > CMB.giveUp) {
      radio('pirB', 'Не стоит он того. Уходим.');
      for (const p of PIRS) if (pirAlive(p) && p.st !== 'disabled') { p.st = 'leave'; p.t = 0; }
      cmbEnd('fled');
    }
  } else if (CMB.ph === 'over') {
    CMB.overT += dt;
    if (CMB.overT > (CMB.outcome === 'fled' ? .2 : 5) && !bdHold()) cmbResume();
  }
}
// the charge of the corridor drive while held, called by interdictTick (06-flow)
function cmbCharge(I, dt) {
  const rate = MODS.engine.h <= 0 ? 0 : PIP_E.chg[CMB.pip.e] / 10;
  I.charge = clamp(I.charge + (I.inCone && rate ? dt * rate : -dt / 14), 0, 1);
  if (I.charge >= 1 && CMB.ph !== 'over') {
    radio('pirB', 'Ушёл, зараза. В другой раз.');
    for (const p of PIRS) if (pirAlive(p) && p.st !== 'disabled') { p.st = 'leave'; p.t = 0; }
    cmbEnd('fled');
  }
}
function cmbObjective(stepCor) {
  { const b = bdObjective(); if (b) return b; }
  const I = S.interdict, s = stepCor.split(' ')[0] + ' · перехват';
  if (CMB.ph === 'warn') return { s, t: 'Пираты: «сбрось груз». ' + Math.max(0, Math.ceil(CMB.warn - CMB.t)) + ' с', i: 'Бежать: нос на зелёное кольцо. Сброс: B дважды. Бой: P', at: I.escAt };
  if (CMB.ph === 'over') return { s, t: CMB.big || 'Бой окончен', i: 'Коридор сейчас вернётся', at: null };
  return { s, t: CMB.armed ? 'Бой: выбей одного, остальные уйдут' : 'Пираты бьют по двигателю', i: (CMB.armed ? 'ЛКМ: огонь, T: цель, 1/2/3: питание. ' : 'P: снять предохранитель. ') + 'Кольцо: заряд ' + Math.round(I.charge * 100) + '%', at: I.escAt };
}
function cmbHolo() {
  { const b = bdHolo(); if (b) return b; }
  if (CMB.ph === 'warn') return { s: 'ПЕРЕХВАТ · ' + Math.max(0, Math.ceil(CMB.warn - CMB.t)) + ' с · КОЛЬЦО, СБРОС ИЛИ БОЙ', col: '#ff7a5c' };
  if (CMB.ph === 'over') return { s: CMB.big, col: '#7fd8a0' };
  const t = CMB.tgt; return { s: t ? 'ЦЕЛЬ ' + t.name + ' · ' + Math.round(t.pos.distanceTo(SHIP.position)) + ' м' : 'БОЙ', col: '#ff7a5c' };
}
function cmbKey(c) {
  if (!flying()) return false;
  if (c === 'Digit1') { cmbPower('w'); return true; }
  if (c === 'Digit2') { cmbPower('s'); return true; }
  if (c === 'Digit3') { cmbPower('e'); return true; }
  if (c === 'Digit4' || c === 'Backspace') { cmbPower('b'); return true; }
  if (c === 'KeyP') { cmbArmKey(); return true; }
  if (c === 'KeyT') { cmbTarget(true); return true; }
  if (c === 'KeyB') { LIFE.cbDrop(); return true; }
  return false;
}
// the left screen's combat page: the five modules, one row each, colour first
function drawModsMfd(c, w, h) {
  mfdHead(c, w, 'МОДУЛИ', CMB.on ? 'бой' : '', '#e2574c');
  const rowH = Math.floor((h - MF - 30) / 5);
  MOD_KEYS.forEach((k, i) => {
    const m = MODS[k], y = MF + 22 + i * rowH, col = m.h <= 0 ? '#ff5a3a' : m.h < .5 ? '#f0b22e' : '#7fd8a0';
    c.fillStyle = '#0d151b'; c.fillRect(10, y, w - 20, rowH - 6);
    c.fillStyle = col; c.fillRect(10, y, 7, rowH - 6);
    fitTxt(c, m.short, 26, y + 4, 120, MF, '#F3F1EC', 700, FT, MF);
    c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(150, y + 12, 220, 14); c.fillStyle = col; c.fillRect(150, y + 12, 220 * m.h, 14);
    fitTxt(c, m.h <= 0 ? 'выбит' : Math.round(m.h * 100) + '%', w - 16, y + 4, 120, MF, col, 700, FT, MF, 'right');
  });
}

// ---------- the headless pilot for __combat.simulate (after Misha's __arcade.simulate) ----------
const _cpq = new T.Quaternion(), _cpm = new T.Matrix4();
function cmbPilot(dt) {
  const o = CMB.sim, I = S.interdict;
  let aim = null;
  if (o.choice === 'run' && I) aim = I.escAt;
  else if (o.pilot && CMB.tgt && CMB.lead) aim = CMB_LEAD;
  if (!aim) { if (o.pilot) K.KeyW = K.KeyS = false; FIRE.down = false; return; }
  _cpm.lookAt(_a.set(0, 0, 0), _b.copy(aim).sub(SHIP.position).normalize(), _up.set(0, 1, 0)); _cpq.setFromRotationMatrix(_cpm);
  SHIP.quaternion.rotateTowards(_cpq, 1.4 * dt); STICK.x = STICK.y = 0; SH.ang.set(0, 0, 0);
  if (o.choice === 'run') return;
  const d = CMB.tgt ? CMB.tgt.pos.distanceTo(SHIP.position) : 1e9;
  K.KeyW = d > 500; K.KeyS = d < 220;
  FIRE.down = o.fire !== false && CMB.armed && CMB.lead && CMB.leadAng < .05 && d < 1200;
}
function cmbState() {
  return {
    on: CMB.on, ph: CMB.ph, outcome: CMB.outcome, choice: CMB.choice, t: +CMB.t.toFixed(2), armed: CMB.armed, pw: CMB.pw, pip: Object.assign({}, CMB.pip),
    shield: Math.round(CMB.shield), hull: Math.round(CMB.hull), heat: +CMB.heat.toFixed(2), shots: CMB.shots, landed: CMB.landed || 0, hitsTaken: CMB.hits,
    mods: Object.fromEntries(MOD_KEYS.map(k => [k, +MODS[k].h.toFixed(2)])),
    pirates: PIRS.map(p => ({ name: p.name, st: p.st, hp: Math.round(p.hp), sh: Math.round(p.sh), sys: Math.round(p.sys), dist: Math.round(p.pos.distanceTo(SHIP.position)), vis: p.vis || '' })),
    events: WEAR.length, result: S.combatResult || null, interdict: !!S.interdict, cor: S.cor ? S.cor.ph : null,
  };
}
// simulate(seconds, {pilot, choice: 'fight' | 'run' | 'drop' | 'none', fire}): runs the game headless at 60 Hz with a pilot
if (typeof window !== 'undefined') window.__combat = {
  state: cmbState, CMB, MODS, WEAR, EVENTS: WEAR, PIRS, FIRE, BOLTS, VIS,
  // probes for the checks: the convergence point, a world point in visor pixels, the guns' muzzle centre
  bore: () => boreAt(V()), visPt: p => { const o = [0, 0]; return visPt(p, o) ? o : null; }, muzzle: () => SHIP.localToWorld(V(0, 1.5, -17.05)),
  press: id => act(id), power: k => cmbPower(k), drop: () => cmbDrop(), target: () => cmbTarget(true),
  simulate(sec = 10, o = {}) {
    const opts = Object.assign({ pilot: true, choice: 'fight', fire: true }, o);
    CMB.sim = opts;
    if (opts.choice === 'fight' && opts.pilot && !CMB.armed) { CMB.guard = true; LIFE.cbArm(); }
    if (opts.choice === 'drop' && CMB.on) cmbDrop();
    const n = Math.round(sec * 60);
    try { for (let i = 0; i < n; i++) tick(1 / 60); }
    finally { CMB.sim = null; FIRE.down = false; K.KeyW = K.KeyS = false; }
    return cmbState();
  },
};
