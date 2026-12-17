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
//  - the visor: a canvas plane on the head at .4 m with brackets, the lead circle and its dashed line, the ring when the
//    lead is on the bore, shield / hull / heat bars, ОРУЖИЕ БОЕВОЕ / ПРЕДОХРАНИТЕЛЬ, a blinking ПОД ОГНЁМ, a red hit
//    vignette, cracks drawn from (i*331)%700 style lines when the hull is under 60;
//  - the head: shake from trauma squared, plus a lean against the turn rate;
//  - the safety switch you flip by hand: hold F to look around, look at the switch, click;
//  - the headless pilot behind __combat.simulate (aims at the lead, fires when close), after __arcade.simulate.
// Not taken: Misha's drones' bodies, his arena, his own ship and flight model, his menus. The ship, its flight, its
// radio, its screens and its corridor are the cargo slice's own.
// What is new here: named standard modules that take the damage and a wear log, pirates who want the cargo and so go
// for the engine and the shield, the 30-second choice (run, drop a pallet, fight), the four outcomes, the escort
// staying at its patrol border, two S1 gun mounts on the hull and a weapons panel by the right knee.

// ---------- state ----------
// ph: '' | 'warn' (the 30 s ultimatum) | 'fight' | 'over' (an outcome is set, the corridor comes back in a few seconds)
const CMB = { on: false, ph: '', t: 0, warn: 30, choice: '', armed: false, guard: false, pw: 's', heat: 0, hot: false, fcd: 0, gun: 0,
  shield: 100, hull: 100, sinceHit: 99, trauma: 0, hitF: 0, shF: 0, tgt: null, shots: 0, hits: 0, outcome: '', overT: 0, big: '', bigT: 0,
  alarm: 0, said: {}, sim: null, visT: 0, pvT: 0, giveUp: 150, endAt: 0, resumed: false };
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
function cmbThrustK() { return (.2 + .8 * MODS.engine.h) * (CMB.on && CMB.pw === 'e' ? 1.25 : 1); }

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
  { id: 'tug', name: '«Жадный»', who: 'pirB', geo: 'tug', r: 11, hp0: 320, sp: 190, turn: .7, dmg: 6, cd: 1.05, burst: 2, hold: [-200, 70, -650], from: [-300, 120, -2600], eng: [[-2.7, 1.7, -11.6], [2.7, 1.7, -11.6], [-2.7, -1.6, -11.6], [2.7, -1.6, -11.6]], bea: [0, 5.4, 4] },
  { id: 'dog', name: '«Шнырь»', who: 'pirS', geo: 'dog', r: 7, hp0: 210, sp: 250, turn: 1.7, dmg: 4, cd: .22, burst: 4, hold: [480, -40, -150], from: [1800, 60, -700], eng: [[0, 0, -7.3]], bea: [0, 1.8, 1] },
  { id: 'drill', name: '«Ржавый»', who: 'pirR', geo: 'drill', r: 7, hp0: 210, sp: 235, turn: 1.55, dmg: 4, cd: .26, burst: 4, hold: [-520, 80, 120], from: [-1900, -80, -300], eng: [[-1.4, .9, -5.3], [1.4, .9, -5.3]], bea: [1.5, 4.5, -1] },
];
const PIRS = PIR_DEF.map(d => {
  const g = new T.Mesh(PIR_GEO[d.geo](), trafMat); g.visible = false; g.userData.cb = 1; g.frustumCulled = true; scene.add(g);
  const eng = d.eng.map(([x, y, z]) => lamp(g, x, y, z, 0xff7a30, d.id === 'tug' ? 4.5 : 4, 3));
  const bea = blinker(g, d.bea[0], d.bea[1], d.bea[2], 0xe2574c, 1.1, Math.random(), 3);
  return Object.assign({}, d, { g, eng, bea, pos: g.position, vel: V(), fwd: V(0, 0, 1), hp: d.hp0, st: 'off', t: 0, cdT: 0, shot: 0, jit: V(), jitT: 0, spin: V(), aimP: V(), vis: false });
});
function pirAlive(p) { return p.st !== 'off' && p.st !== 'gone'; }
function pirArmed(p) { return p.st === 'attack' || p.st === 'break' || p.st === 'dock' || p.st === 'hold' || p.st === 'arrive'; }

// ---------- bolts: one instanced mesh per side, pooled ----------
const BOLTS = (() => {
  const mk = (col, len, w) => {
    const im = new T.InstancedMesh(new T.BoxGeometry(w, w, 1), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(5), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), 160);
    im.count = 0; im.frustumCulled = false; im.userData.cb = 1; scene.add(im);
    const pool = []; for (let i = 0; i < 160; i++) pool.push({ p: V(), o: V(), v: V(), life: 0, dmg: 0, src: null });
    return { im, pool, n: 0, len };
  };
  return { ours: mk(0x7fe9ff, 16, .45), theirs: mk(0xff6a3a, 12, .6) };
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
const PW_NAME = { w: 'ОРУЖ', s: 'ЩИТ', e: 'ДВИГ' }, PW_LONG = { w: 'оружие', s: 'щит', e: 'двигатель' };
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
  fitTxt(c, 'ОРУЖИЕ', 150, 10, 200, 38, '#e2574c', 700, FT, 30);
  // the safety's caption: the state in its colour, big
  fitTxt(c, CMB.armed ? 'БОЕВОЕ' : CMB.guard ? 'КОЛПАЧОК' : 'ПРЕДОХР.', 118, 84, 250, 38, CMB.armed ? '#ff6a4a' : CMB.guard ? '#f0b22e' : '#7fd8a0', 700, FT, 30);
  fitTxt(c, 'СБРОС', 446, 136, 130, 34, '#f0b22e', 700, FT, 28, 'center');
  // the heat strip along the top right
  c.fillStyle = '#1d252c'; c.fillRect(372, 22, 128, 14); c.fillStyle = CMB.hot ? '#ff5a3a' : '#f0b22e'; c.fillRect(372, 22, 128 * clamp(CMB.heat, 0, 1), 14);
  for (const [k, px] of [['w', 92], ['s', 256], ['e', 420]]) {
    const on = CMB.pw === k;
    c.fillStyle = on ? (k === 'w' ? '#a03a2a' : k === 's' ? '#2a7f86' : '#9a7a22') : '#1a2026'; c.fillRect(px - 64, 160, 128, 44);
    fitTxt(c, PW_NAME[k], px, 214, 150, 38, on ? '#F3F1EC' : '#7d8a96', 700, FT, 30, 'center');
  }
}
function wpKey() { return [S.power ? 1 : 0, CMB.armed, CMB.guard, CMB.pw, Math.round(CMB.heat * 20), CMB.hot].join('|'); }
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
    CMB.armed = true; play('switch'); say('Оружие: боевое. Левая кнопка мыши: огонь, T: следующая цель');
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
  'cbPw:w': () => 'Питание: оружие (1)', 'cbPw:s': () => 'Питание: щит (2)', 'cbPw:e': () => 'Питание: двигатель (3)',
});
function cmbPower(k) {
  if (!S.power) { play('deny'); return; }
  if (CMB.pw === k) return;
  CMB.pw = k; play('click'); say('Питание на ' + PW_LONG[k] + (k === 'w' ? ': чаще огонь, меньше нагрев' : k === 's' ? ': щит быстрее встаёт' : ': тяга и заряд коридора быстрее'));
}

// ---------- the visor: a canvas on the head, .4 m in front of the eye ----------
const VIS_D = .4, VIS_H = 2 * VIS_D * Math.tan(31 * Math.PI / 180) * .9;
const VIS = { tex: null, m: null, key: '' };
VIS.tex = canvasTex(1024, 576, (c, w, h) => drawVisor(c, w, h));
VIS.m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: VIS.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
VIS.m.position.set(0, 0, -VIS_D); VIS.m.renderOrder = 999; VIS.m.visible = false; VIS.m.userData.cb = 1; VIS.m.frustumCulled = false; camera.add(VIS.m);
// its own layer, seen only by the pilot's camera: the screen cameras (rear, belly, the corner picture) never draw it
VIS.m.layers.set(6); camera.layers.enable(6);
// world point to visor canvas pixels (the plane covers 90% of the frame both ways)
function visPt(p, out) {
  _d.copy(p).project(camera);
  if (_d.z > 1) return null;
  out[0] = 512 + _d.x / .9 * 512; out[1] = 288 - _d.y / .9 * 288; return out;
}
const _vp = [0, 0], _vl = [0, 0];
// the text sizes on this canvas: it spans ~720 of the ~800 frame px on Full HD, so 1 canvas px is ~1.25 frame px.
// 16 px here is 20 px on the screen, 19 px is 24 px: every letter on the visor is between those (the brief's rule).
const VF = { s: 16, m: 17, l: 19 };
function vtxt(c, s, x, y, size, col, align = 'left', wt = 600) { c.font = wt + ' ' + size + 'px ' + FM; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'top'; c.fillText(s, x, y); c.textAlign = 'left'; }
function vbar(c, x, y, w, k, col, lab) {
  c.fillStyle = 'rgba(4,10,14,.55)'; c.fillRect(x - 6, y - 4, w + 12, 40);
  vtxt(c, lab, x, y, VF.s, col); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x, y + 22, w, 8);
  c.fillStyle = col; c.fillRect(x, y + 22, w * clamp(k, 0, 1), 8);
}
function drawVisor(c, w, h) {
  c.clearRect(0, 0, w, h);
  if (!CMB.on && CMB.bigT <= 0 && !CMB.armed) return;
  const red = '#ff5a3a', amber = '#f0b22e', cyan = '#63d3d8', green = '#7fd8a0';
  // the red vignette after a hit
  if (CMB.hitF > .02) {
    const g = c.createRadialGradient(512, 288, 200, 512, 288, 620); g.addColorStop(0, 'rgba(255,40,20,0)'); g.addColorStop(1, 'rgba(255,40,20,' + (CMB.hitF * .55).toFixed(3) + ')');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  // cracks in the visor glass once the hull is under 60 (deterministic lines, Misha's way)
  if (CMB.hull < 60) {
    const n = Math.min(9, 1 + Math.floor((60 - CMB.hull) / 7));
    c.strokeStyle = 'rgba(220,235,245,.42)'; c.lineWidth = 1.5;
    for (let i = 0; i < n; i++) {
      let x = 120 + (i * 331) % 780, y = 60 + (i * 197) % 450; c.beginPath(); c.moveTo(x, y);
      for (let j = 1; j < 6; j++) { x += ((i * 53 + j * 97) % 90) - 45; y += ((i * 71 + j * 43) % 70) - 35; c.lineTo(x, y); }
      c.stroke();
    }
  }
  if (CMB.on || CMB.armed) {
    // brackets on every pirate, the target's name and range, its lead circle with the dashed line, the ring on the bore
    const eye = camera.position;
    for (const p of PIRS) {
      if (!pirAlive(p) || !p.g.visible) continue;
      if (!visPt(p.pos, _vp)) continue;
      const d = p.pos.distanceTo(eye), s = clamp(2600 / d, 12, 60), isT = CMB.tgt === p;
      const col = p.st === 'disabled' ? '#9aa6ad' : isT ? red : amber;
      c.strokeStyle = col; c.lineWidth = isT ? 3 : 2; c.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = _vp[0] + sx * s, y = _vp[1] + sy * s; c.moveTo(x - sx * s * .45, y); c.lineTo(x, y); c.lineTo(x, y - sy * s * .45); }
      c.stroke();
      if (isT || p.st === 'disabled') vtxt(c, p.name + ' ' + (d > 1500 ? (d / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(d) + ' м') + (p.st === 'disabled' ? ' · дрейф' : ''), _vp[0], _vp[1] + s + 6, VF.s, col, 'center');
    }
    const t = CMB.tgt;
    if (t && pirAlive(t) && t.st !== 'disabled' && CMB.lead && visPt(CMB.leadP, _vl) && visPt(t.pos, _vp)) {
      c.strokeStyle = 'rgba(255,120,90,.8)'; c.lineWidth = 1.5; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(_vp[0], _vp[1]); c.lineTo(_vl[0], _vl[1]); c.stroke(); c.setLineDash([]);
      c.strokeStyle = CMB.onBore ? green : red; c.lineWidth = 3; c.beginPath(); c.arc(_vl[0], _vl[1], 13, 0, 7); c.stroke();
      if (CMB.onBore) { c.beginPath(); c.arc(512, 288, 30, 0, 7); c.stroke(); }
    }
    // the bore cross
    c.strokeStyle = CMB.armed ? red : 'rgba(99,211,216,.7)'; c.lineWidth = 2; c.beginPath();
    c.moveTo(500, 288); c.lineTo(488, 288); c.moveTo(524, 288); c.lineTo(536, 288); c.moveTo(512, 300); c.lineTo(512, 312); c.stroke();
    vtxt(c, CMB.armed ? 'ОРУЖИЕ БОЕВОЕ' : 'ПРЕДОХРАНИТЕЛЬ', 512, 330, VF.m, CMB.armed ? red : green, 'center', 700);
    if (CMB.hot) vtxt(c, 'ПЕРЕГРЕВ', 512, 354, VF.m, red, 'center', 700);
    // left: speed and throttle; right: shield, hull, heat; the modules under them
    const sp = SH.vel.length();
    c.fillStyle = 'rgba(4,10,14,.55)'; c.fillRect(40, 380, 190, 70);
    vtxt(c, Math.round(sp) + ' м/с', 52, 388, VF.l, cyan, 'left', 700);
    c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(52, 420, 160, 8); c.fillStyle = cyan; c.fillRect(52, 420, 160 * clamp(SH.thr, 0, 1), 8);
    vtxt(c, 'ПИТ: ' + PW_NAME[CMB.pw], 52, 456, VF.s, amber);
    vbar(c, 790, 380, 190, CMB.shield / 100, CMB.shF > .1 ? '#bff6ff' : cyan, 'ЩИТ ' + Math.round(CMB.shield));
    vbar(c, 790, 424, 190, CMB.hull / 100, CMB.hull < 35 ? red : CMB.hull < 60 ? amber : green, 'КОРПУС ' + Math.round(CMB.hull));
    vbar(c, 790, 468, 190, CMB.heat, CMB.hot ? red : amber, 'НАГРЕВ');
    { let x = 790; const y = 520;
      c.fillStyle = 'rgba(4,10,14,.55)'; c.fillRect(784, y - 4, 206, 28);
      for (const k of MOD_KEYS) { const m = MODS[k], col = m.h <= 0 ? red : m.h < .5 ? amber : green; c.fillStyle = col; c.fillRect(x, y, 34, 6); c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(x, y + 8, 34, 3); c.fillStyle = col; c.fillRect(x, y + 8, 34 * m.h, 3); x += 40; }
      vtxt(c, MODS.engine.h <= 0 ? 'ДВИГАТЕЛЬ ВЫБИТ' : MODS.life.h < .5 ? 'ЖО: УТЕЧКА' : '', 790, 548, VF.s, red, 'left', 700); }
    // the top: the ultimatum timer and the three answers, or the run charge
    if (CMB.on && S.interdict) {
      const I = S.interdict;
      if (CMB.ph === 'warn') {
        const left = Math.max(0, Math.ceil(CMB.warn - CMB.t));
        c.fillStyle = 'rgba(4,10,14,.6)'; c.fillRect(212, 14, 600, 94);
        vtxt(c, 'ПЕРЕХВАТ · ' + left + ' с', 512, 20, VF.l, left <= 10 ? red : amber, 'center', 700);
        vtxt(c, 'нос на кольцо: бежать · B дважды: сброс', 512, 50, VF.s, '#e8eef2', 'center');
        vtxt(c, 'F + клик по предохранителю: бой', 512, 76, VF.s, '#e8eef2', 'center');
      }
      if (I.charge > .001 || I.inCone || CMB.ph === 'fight') {
        const y = CMB.ph === 'warn' ? 116 : 20;
        c.fillStyle = 'rgba(4,10,14,.6)'; c.fillRect(352, y, 320, 50);
        vtxt(c, MODS.engine.h <= 0 ? 'КОРИДОР: НЕТ ТЯГИ' : I.inCone ? 'ЗАРЯД КОРИДОРА' : 'КОЛЬЦО ' + Math.round(I.ang || 0) + '°', 512, y + 4, VF.s, I.inCone ? green : amber, 'center', 700);
        c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(372, y + 30, 280, 8); c.fillStyle = I.inCone ? green : amber; c.fillRect(372, y + 30, 280 * I.charge, 8);
      }
    }
    if (CMB.sinceHit < 1.5 && (now % .5) < .3) vtxt(c, 'ПОД ОГНЁМ', 512, 236, VF.l, red, 'center', 700);
  }
  if (CMB.bigT > 0) { c.fillStyle = 'rgba(4,10,14,.65)'; c.fillRect(162, 170, 700, 48); vtxt(c, CMB.big, 512, 180, VF.l, '#F3F1EC', 'center', 700); }
}
function visorTick(dt) {
  const on = P.mode === 'seat' && !S.clamped && S.power && (CMB.on || CMB.armed || CMB.bigT > 0);
  VIS.m.visible = on;
  if (!on) return;
  VIS.m.scale.set(VIS_H * camera.aspect, VIS_H, 1);
  if ((CMB.visT -= dt) <= 0) { CMB.visT = 1 / 30; VIS.tex.redraw(); }
}

// ---------- the head: trauma shakes it, the turn rate leans it ----------
function cmbHead(dt) {
  if (P.mode !== 'seat' || (!CMB.on && CMB.trauma <= 0)) return;
  const tr = CMB.trauma * CMB.trauma;
  if (tr > 0) camera.rotateX((Math.random() - .5) * tr * .06).rotateY((Math.random() - .5) * tr * .06).rotateZ((Math.random() - .5) * tr * .08);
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
  radio('pirB', 'К-12, слушай сюда. Глушилка наша, сектор наш. Сбрось груз и лети куда летел. Тридцать секунд.', 'fight');
  later(3, () => { if (CMB.on && CMB.ph !== 'over') radio('self', 'Нас выдернули из коридора. Три метки на радаре. Сокол остался у границы патруля.', 'fight'); });
  later(6.5, () => { if (CMB.on && CMB.ph === 'warn') say(CMB.armed ? 'Оружие готово. Нос на кольцо: бежать. B дважды: сброс платформы' : 'Три пути: нос на зелёное кольцо, сброс платформы (B дважды) или бой: держи F, посмотри вниз направо на пульт «ОРУЖИЕ», клик по предохранителю'); });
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
  if (why !== 'arm' && !CMB.armed) later(2.5, () => { if (CMB.on && CMB.ph === 'fight' && !CMB.armed) say('Предохранитель: держи F, посмотри вниз направо на пульт «ОРУЖИЕ», клик по колпачку и ещё клик'); });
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
function cmbHitShip(dmg, zi, src) {
  CMB.sinceHit = 0; CMB.hits++;
  if (CMB.shield > 0) {
    CMB.shield = Math.max(0, CMB.shield - dmg * 1.6); CMB.shF = 1; CMB.trauma = Math.min(1, CMB.trauma + .12);
    cmbSfx('shieldHit');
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
  cmbSfx('hullHit');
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
    const speed = Math.max(p.sp, SH.vel.length() + 60);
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
      if (p.t > 1.6 || p.pos.distanceTo(ship) > 700) { p.st = 'attack'; p.t = 0; }
    }
    if (p.id === 'tug' && MODS.engine.h <= 0 && CMB.ph === 'fight') { p.st = 'dock'; p.t = 0; }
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
  const eOn = p.st !== 'disabled' && p.st !== 'gone';
  for (const e of p.eng) { e.visible = eOn; if (eOn) { const k = (p.id === 'tug' ? 4.5 : 4) * (.8 + .4 * Math.random()); e.scale.set(k, k, 1); } }
}
function pirHit(p, dmg, at) {
  if (p.st === 'disabled') { blastAt(at, 2, .2, 0xffd27a); return; }
  p.hp -= dmg; blastAt(at, 3.2, .22, 0xffb070);
  if (p.hp <= p.hp0 * .2) pirDisable(p);
  else if (CMB.ph === 'warn') cmbFight('shot');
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
function cmbGuns(dt) {
  CMB.fcd -= dt;
  CMB.heat = Math.max(0, CMB.heat - dt * .33);
  if (CMB.hot && CMB.heat < .35) CMB.hot = false;
  const t = CMB.tgt; CMB.lead = false; CMB.onBore = false;
  const f = _c.copy(fwd());
  if (t && t.st !== 'disabled' && pirAlive(t)) {
    _b.copy(SHIP.position).addScaledVector(f, -15);
    leadPoint(_b, SH.vel, t.pos, t.vel, BOLT_V, CMB_LEAD); CMB.lead = true;
    CMB.leadAng = f.angleTo(_a.copy(CMB_LEAD).sub(_b).normalize()); CMB.onBore = CMB.leadAng < .05;
  }
  if (FIRE.down && !CMB.armed && CMB.on && (!CMB.said.safeT || now - CMB.said.safeT > 3)) { CMB.said.safeT = now; play('deny'); say('Оружие на предохранителе: держи F, посмотри на пульт «ОРУЖИЕ» внизу справа, клик'); }
  if (!(FIRE.down && CMB.armed && flying() && S.power) || CMB.fcd > 0) return;
  if (CMB.hot) { if (!CMB.said.hotT || now - CMB.said.hotT > 2) { CMB.said.hotT = now; cmbSfx('hot'); } return; }
  const guns = [MODS.gunL.h > 0, MODS.gunR.h > 0];
  if (!guns[0] && !guns[1]) { if (!CMB.said.noGun) { CMB.said.noGun = 1; say('Оба орудия выбиты'); } return; }
  let i = CMB.gun = (CMB.gun + 1) % 2; if (!guns[i]) i = CMB.gun = 1 - i;
  SHIP.localToWorld(_d.copy(MUZ[i]));
  // gimbal assist: inside .05 rad of the lead the bolt goes to the lead, otherwise straight down the bore
  const dir = CMB.onBore ? _a.copy(CMB_LEAD).sub(_d).normalize() : _a.copy(f);
  boltAdd(BOLTS.ours, _d, _b.copy(dir).multiplyScalar(BOLT_V).add(SH.vel), 1.6, CMB.pw === 'w' ? 10 : 8, null);
  GUNS[i].k = 1; CMB.shots++;
  CMB.fcd = CMB.pw === 'w' ? .085 : .12;
  CMB.heat += CMB.pw === 'w' ? .022 : .034;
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
          if (segDist(b.o, b.p, p.pos) < p.r) { pirHit(p, b.dmg, b.p); CMB.landed = (CMB.landed || 0) + 1; hit = true; break; }
        }
      } else {
        for (let z = 0; z < ZONES.length; z++) {
          if (segDist(b.o, b.p, ZW[z]) < ZONES[z].r + (CMB.shield > 0 ? 2.5 : 0)) { cmbHitShip(b.dmg, z, b.src); blastAt(b.p, CMB.shield > 0 ? 5 : 3.5, .25, CMB.shield > 0 ? 0x7fe9ff : 0xffa060); hit = true; break; }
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
  const cap = 100 * MODS.shield.h, [rate, wait] = CMB.pw === 's' ? [22, 2] : [10, 3.5];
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
  const rate = MODS.engine.h <= 0 ? 0 : (CMB.pw === 'e' ? 1.5 : 1) / 10;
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
  if (CMB.ph === 'warn') return { s, t: 'Пираты: «сбрось груз». ' + Math.max(0, Math.ceil(CMB.warn - CMB.t)) + ' с', i: 'Бежать: нос на зелёное кольцо. Сброс: B дважды. Бой: F + клик по предохранителю', at: I.escAt };
  if (CMB.ph === 'over') return { s, t: CMB.big || 'Бой окончен', i: 'Коридор сейчас вернётся', at: null };
  return { s, t: CMB.armed ? 'Бой: выбей одного, остальные уйдут' : 'Пираты бьют по двигателю', i: (CMB.armed ? 'ЛКМ: огонь, T: цель, 1/2/3: питание. ' : 'F + клик: предохранитель. ') + 'Кольцо: заряд ' + Math.round(I.charge * 100) + '%', at: I.escAt };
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
    on: CMB.on, ph: CMB.ph, outcome: CMB.outcome, choice: CMB.choice, t: +CMB.t.toFixed(2), armed: CMB.armed, pw: CMB.pw,
    shield: Math.round(CMB.shield), hull: Math.round(CMB.hull), heat: +CMB.heat.toFixed(2), shots: CMB.shots, landed: CMB.landed || 0, hitsTaken: CMB.hits,
    mods: Object.fromEntries(MOD_KEYS.map(k => [k, +MODS[k].h.toFixed(2)])),
    pirates: PIRS.map(p => ({ name: p.name, st: p.st, hp: Math.round(p.hp), dist: Math.round(p.pos.distanceTo(SHIP.position)) })),
    events: WEAR.length, result: S.combatResult || null, interdict: !!S.interdict, cor: S.cor ? S.cor.ph : null,
  };
}
// simulate(seconds, {pilot, choice: 'fight' | 'run' | 'drop' | 'none', fire}): runs the game headless at 60 Hz with a pilot
if (typeof window !== 'undefined') window.__combat = {
  state: cmbState, CMB, MODS, WEAR, EVENTS: WEAR, PIRS, FIRE,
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
