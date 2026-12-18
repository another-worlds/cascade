// ================= the cockpit, prototype 2 =================
// Built after Star Citizen's medium freighters: the pilot sits in a glass nose; four screens stand in one tight arc in front
// of the seat (left: ship and radio pages, centre: flight and cargo, right: one camera with a view selector); every switch
// is on one strip at the console lip in front of the pilot; a real stick and throttle on the armrests; the flight overlay is
// a hologram that a projector on the dash throws into the air in front of the seat.
const CK = { scr: [], holo: null, beam: null, light: true, land: true, rmb: false, lean: V(), pv: null, t: 0, ts: 0, feed: '', camSel: 'auto', sel: 'self', rdR: 1 };
// Text size, decided Dec 17 on Лёша's word that the text was too big at Full HD (not yet seen by him). On a 1920x1080 screen
// the browser shows the stage about 800 px tall (the page caps it at 820). There a letter's body height (descender to
// ascender) is about 22 px for the seated eye at rest and never under 18 px, XAG 101's floor for PC, when looking down at
// the side screens. A screen canvas pixel is ~0.79 frame px at rest and ~0.63 looking down; a hologram pixel ~0.47.
const MF = 28;   // the smallest letter on a cockpit screen, in canvas px (see the note over mfdHead)
const HF = 32;   // the hologram's letter, in px on its 1024x568 canvas: about 15 px in a 1080 px frame (was 48, ~23 px: Лёша, «текст меньше»)
// the camera screen's views: one render target, one camera, a selector on the soft keys (auto picks what matters now)
const CAMK = ['hold', 'belly', 'rear', 'escort', 'auto'], CAMKN = { hold: 'ТРЮМ', belly: 'БРЮХО', rear: 'КОРМА', escort: 'ЭСКОРТ', auto: 'АВТО' };
const CAMV = { hold: 'ТРЮМ', belly: 'ПОД БРЮХОМ', rear: 'КОРМА', escort: 'ЭСКОРТ', lift: 'ЛИФТ' };
function escortNear() { return typeof ESCORT !== 'undefined' && ESCORT.list.some(e => e.st !== 'off'); }
function camFeed() {
  if (CK.camSel !== 'auto') return CK.camSel === 'escort' && !escortNear() ? 'rear' : CK.camSel;
  if (S.interdict) return 'rear';
  if (!S.clamped && (S.beam || floorUnder(SHIP.position) > -1e8)) return 'belly';   // hovering over a pad: the feet
  if (S.clamped || S.loading === 1) return 'hold';
  if (escortNear()) return 'escort';
  return 'rear';
}
const HOLO = { W: 1.8, H: 1.0, Z: -16.55 };          // the projected plane, ship-local, centred on the pilot's eye line
function holoOn() { return !!(CK.holo && CK.holo.visible); }

// ---------- the screens' slots and pages (rule К-5 of ПВ-031, after Drake's Cutter) ----------
// One MFD size, 18 by 13.5 cm at 60 cm from the eye. A slot is an angle from the eye: yaw (to the left +), pitch (down -).
// Their outlines with the bezels never overlap each other or the module panel, and in the middle of the frame nothing comes higher than
// 30 degrees under the eye, so the glass stays open (tests/screens.js and tests/view.js check both).
const MFD = { W: .18, H: .135, R: .6, px: 512 };
const MFD_ORDER = ['self', 'radar', 'target', 'power'];
const MFD_SLOTS = { self: [30, -29], radar: [0, -38], target: [-30, -29], power: [0, -59] };
const MFD_PAGES = { self: ['state', 'cargo', 'comms'], radar: ['radar'], target: ['target', 'cam'], power: ['power'] };
const MFD_NAME = { state: 'СОСТОЯНИЕ', cargo: 'ГРУЗ', comms: 'СВЯЗЬ', radar: 'РАДАР', target: 'ЦЕЛЬ', cam: 'КАМЕРА', power: 'МОЩНОСТЬ' };
// five keys under each screen: [pick id, caption]; a page key, a power preset, the camera's view
const MFD_KEYS = {
  self: [['pg:self:state', 'СОСТ'], ['pg:self:cargo', 'ГРУЗ'], ['pg:self:comms', 'СВЯЗЬ'], null, null],
  radar: [['rd:range', 'ДАЛЬН'], null, null, null, null],
  target: [['pg:target:target', 'ЦЕЛЬ'], ['pg:target:cam', 'КАМ'], ['camNext', 'ВИД'], ['tgtNext', 'СЛЕД'], null],
  power: [['cbPw:w', 'БОЙ'], ['cbPw:s', 'ЩИТ'], ['cbPw:e', 'БЕГ'], ['cbPw:b', 'БАЛ'], null],
};
// the module panel, low on the right: its centre 54 degrees right and 47 down (rule К-5: within 60 and 50), under the
// target screen; two rows of five, the props and the guarded weapons button on the outer side
const MPANEL = { yaw: -54, pitch: -47, R: .6, W: .2, H: .13,
  BTN: [['ckLight', 'СВЕТ', '#ffd9a0', 0, 0], ['ckLand', 'ОГНИ', '#ffd9a0', 0, 1], ['cbDrop', 'СБРОС', '#f0b22e', 0, 2], ['comm', 'ДИСП', '#f0b22e', 0, 3], ['power', 'ПИТ', '#e2574c', 0, 4],
    ['cbPw:w', 'БОЙ', '#ff6a4a', 1, 0], ['cbPw:s', 'ЩИТ', '#63d3d8', 1, 1], ['cbPw:e', 'БЕГ', '#f0b22e', 1, 2], ['cbPw:b', 'БАЛ', '#e8e2d4', 1, 3], ['cbArm', 'ОРУЖ', '#ff5a3a', 1, 4]] };
// Drake's amber: one hue in three strengths, red for danger
const AMB = { hi: '#ffc46e', mid: '#f29b38', lo: '#8a5520', dim: '#3a2410', bg: '#0c0703', red: '#ff5a3a', ink: '#ffe6c2' };
// letters on a 512 px MFD canvas: 15 and 18 px come out at about 10 and 12 px on Full HD at rest, two times smaller than
// before (Лёша: «шрифт меньше в 2-3 раза»); a focused screen (F, right button) fills 70 % of the frame and reads easily
const MFL = 15, MFM = 18, MFB = 26;
// a point at yaw, pitch (degrees) and distance r from the eye, in the cockpit's own frame (CKROOT)
function mfdAt(yawDeg, pitchDeg, r = MFD.R) {
  const a = yawDeg * Math.PI / 180, b = pitchDeg * Math.PI / 180, hd = r * Math.cos(b), E = SEAT_EYE_LOCAL;
  return V(E.x - hd * Math.sin(a), E.y + r * Math.sin(b), E.z - hd * Math.cos(a));
}
// a value from a file that loads later (06j, 06l): null until that file has run (a const is out of reach before it)
function late(n) { try { return n === 'CMB' ? CMB : n === 'MODS' ? MODS : n === 'PIRS' ? PIRS : n === 'LOOT' ? LOOT : null; } catch (err) { return null; } }
function mfdKeyOn(slot, id) {
  const R = CK.mfd && CK.mfd[slot]; if (!R) return false;
  if (id.startsWith('pg:')) return R.page === id.split(':')[2];
  if (id.startsWith('cbPw:')) return late('CMB') && CMB.pw === id.slice(5);
  if (id === 'rd:range') return true;
  return false;
}

(function buildCockpit() {
  const g = CKROOT, D = (x, y, z) => V(x, y, z);   // built in the cockpit's own frame, carried to the bridge by CKROOT (02s)
  const bezM = std({ color: 0x1d1b18, metalness: .55, roughness: .5 }), keyM = std({ color: 0x2b2824, metalness: .4, roughness: .6 });   // Drake's dark gunmetal
  const look = (p, k = 1) => { const e = SEAT_EYE_LOCAL.clone().sub(p); return [Math.atan2(e.x, e.z) * k, -Math.atan2(e.y, Math.hypot(e.x, e.z))]; };
  // ---------- the four screens, after Drake's Cutter (Лёша's reference, 18.12) and rule К-5 of ПВ-031 ----------
  // Four MFDs of one size, each in its own slot: none over another, none over the middle of the glass, none over the
  // module panel. Left СВОЁ (state, cargo, radio), right ЦЕЛЬ (target, camera), the radar under the glass in the middle,
  // МОЩНОСТЬ low in the middle. More to show means another page on the same screen (‹ page › on its bottom bar), never a
  // screen over a screen. Amber on black as on Drake's MFDs. Text is small (rule К-4: a glance shows colour and bars, the
  // words are read by focusing the screen with F and the right button).
  CK.units = {}; CK.mfd = {};
  SH.mfd = []; CK.camLab = [];
  const lipM = std({ color: 0x2a2621, metalness: .6, roughness: .45 }), boltM = std({ color: 0x6e6658, metalness: .8, roughness: .35 });
  for (const slot of MFD_ORDER) {
    const [yaw, pitch] = MFD_SLOTS[slot], p = mfdAt(yaw, pitch), [ry, rx] = look(p);
    const u = new T.Group(); u.position.copy(p); u.rotation.set(rx, ry, 0, 'YXZ'); g.add(u);
    const W = MFD.W, H = MFD.H;
    // a chunky bezel with four bolts and a row of five keys under the glass, on a stub arm into the console (Drake's MFD box)
    box(W + .05, H + .075, .045, bezM, 0, -.012, -.028, u);
    box(W + .022, H + .05, .01, lipM, 0, -.012, -.007, u);
    for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) box(.008, .008, .006, boltM, sx * (W / 2 + .014), -.012 + sy * (H / 2 + .024), -.002, u);
    box(W * .6, .006, .006, glow(0xf29b38, 1.4), 0, H / 2 + .02, -.001, u);
    { const arm = box(.05, .14, .045, bezM, 0, -H / 2 - .09, -.05, u); arm.castShadow = false; }
    const keys = [];
    for (let i = 0; i < 5; i++) { const k = box(.03, .013, .012, keyM, -W / 2 + W * (i + .5) / 5, -H / 2 - .03, 0, u); keys.push(k); }
    const m = screen(u, W, H, MFD.px, Math.round(MFD.px * H / W), (c, w, h) => mfdGate(c, w, h, (c2, w2, h2) => drawMfd(slot, c2, w2, h2), slot === 'radar'), D(0, 0, .002), 0);
    m.userData.group = slot; m.userData.unit = u; u.userData.screenOf = m; m.material.color.setScalar(2.2); CK.scr.push(m);
    m.userData.pick = 'scr:' + slot;   // a click on the glass turns the page; F + the right button focuses it
    // the key captions: one thin strip under the glass, painted (one texture, one draw)
    const kc = screen(u, W, .014, 512, 34, (c, w, h) => { c.fillStyle = '#0a0705'; c.fillRect(0, 0, w, h); MFD_KEYS[slot].forEach((k, i) => { if (k) fitTxt(c, k[1], w * (i + .5) / 5, 4, w / 5 - 8, 24, mfdKeyOn(slot, k[0]) ? AMB.hi : AMB.lo, 700, FT, 18, 'center'); }); }, D(0, -H / 2 - .015, .003), 0);
    CK.camLab.push(kc);
    MFD_KEYS[slot].forEach((k, i) => { if (!k) return; const hit = box(.042, .03, .03, HM.off, keys[i].position.x, keys[i].position.y, .012, u); hit.userData.pick = k[0]; keys[i].userData.key = k[0]; });
    const rec = { u, m, keys, kc, page: MFD_PAGES[slot][0] };
    // the target screen carries the camera too: a second plane over the glass, shown on its КАМЕРА page
    if (slot === 'target') {
      const cm = new T.Mesh(new T.PlaneGeometry(W, H * .82), new T.MeshBasicMaterial({ color: 0x050708, toneMapped: false }));
      cm.position.set(0, H * .09, .0035); cm.visible = false; u.add(cm); cm.userData.unit = u; cm.userData.pick = 'camNext';
      SH.mfd.push(cm); rec.cam = cm;
    }
    CK.units[slot] = u; CK.mfd[slot] = rec;
  }
  // the old names other files read
  CK.ship = CK.mfd.self.m; CK.nav = CK.mfd.radar.m; CK.cargo = CK.mfd.power.m; CK.radio = CK.mfd.self.m;
  // a warm pool of light from each pair of screens onto the console under them
  CK.pools = [[25, 0xffb868], [-25, 0xffa850]].map(([yaw, c]) => { const l = new T.PointLight(c, 0, .9, 2); const p = mfdAt(yaw, -36); l.position.set(p.x * .9, p.y - .06, SEAT_EYE_LOCAL.z + (p.z - SEAT_EYE_LOCAL.z) * .8); g.add(l); return l; });
  // the console under them: a low shelf that continues the dash toward the pilot (the screens' arms go into it)
  { const shelfM = std({ color: 0x1f1c19, metalness: .55, roughness: .45 });
    const sh = slab(-.62, .62, 2.08, 2.15, -14.95, -14.36, shelfM); sh.castShadow = false;
    const ln = slab(-.58, .58, 2.075, 2.085, -14.37, -14.36, glow(0xffc77a, 1.2)); ln.castShadow = false; CK.lipLight = ln;
  }

  // ---------- the module panel, low on the right (rules К-5 and К-7) ----------
  // Big buttons with 3-5 letter names, lit when on, each press seen (the button goes in) and heard (a click). Nothing stands
  // between it and the eye: from the seat its centre lies 54 degrees to the right and 47 degrees down. It replaces the switch
  // strip and the weapons panel at the knee (ПВ-033: no knee panel on the first day).
  { const o = new T.Group(); o.position.copy(mfdAt(MPANEL.yaw, MPANEL.pitch, MPANEL.R)); const [ry, rx] = look(o.position); o.rotation.set(rx, ry, 0, 'YXZ'); g.add(o); CK.mpanel = o;
    box(MPANEL.W + .03, MPANEL.H + .03, .04, bezM, 0, 0, -.022, o);
    for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) box(.008, .008, .006, boltM, sx * (MPANEL.W / 2 + .006), sy * (MPANEL.H / 2 + .006), -.001, o);
    // the captions and the lit frames are painted on the face plate; the buttons are real boxes in front of it
    CK.mface = screen(o, MPANEL.W, MPANEL.H, 640, Math.round(640 * MPANEL.H / MPANEL.W), (c, w, h) => drawModPanel(c, w, h), D(0, 0, .0005), 0);
    CK.mface.material.color.setScalar(1.5);
    CK.mbtn = {};
    MPANEL.BTN.forEach(([id, name, col, row, i]) => {
      const x = -MPANEL.W / 2 + MPANEL.W * (i + .5) / 5, y = row ? -.026 : .03;
      if (id === 'comm' || id === 'power') {   // the ship's own props (02s): the dispatcher call and the guarded master switch
        const pr = SH.props[id]; o.add(pr); pr.position.set(x, y, .006); pr.rotation.set(Math.PI / 2, 0, 0); pr.scale.setScalar(.36);
        CK.mbtn[id] = { b: null, col }; return;
      }
      const b = box(.032, .028, .014, std({ color: 0x2b2622, metalness: .4, roughness: .55, emissive: new T.Color(col), emissiveIntensity: 0 }), x, y, .008, o);
      const hit = box(.039, .046, .05, HM.off, x, y, .02, o); hit.userData.pick = id;
      CK.mbtn[id] = { b, col, z: .008, on: -1 };
    });
    // the weapons button has a red flip cover, as the knee panel had (Misha's arming switch, now in reach)
    { const B = CK.mbtn.cbArm.b, cv = new T.Group(); cv.position.set(B.position.x, B.position.y + .017, .016); o.add(cv); CK.mbtn.cbArm.cover = cv;
      box(.038, .034, .008, new T.MeshStandardMaterial({ color: 0xc8322a, roughness: .45, transparent: true, opacity: .8 }), 0, -.018, .004, cv); }
  }

  // ---------- the stick on the right armrest, the throttle on the left, gloved hands on both ----------
  { const st = SH.seat, glove = std({ color: 0x2a2f33, roughness: .8 });
    const sb = cyl(.045, .055, .05, M.dark, 14, st); sb.position.set(.42, 1.02, -.34);
    CK.stick = new T.Group(); CK.stick.position.set(.42, 1.045, -.34); st.add(CK.stick);
    { const r = cyl(.014, .016, .15, HM.chrome, 10, CK.stick); r.position.y = .075; }
    box(.05, .11, .055, M.black, 0, .19, 0, CK.stick); box(.02, .02, .02, HM.red, 0, .25, -.02, CK.stick);
    CK.hands = [box(.075, .07, .1, glove, .0, .19, .045, CK.stick)];
    box(.1, .02, .26, keyM, -.42, 1.015, -.3, st);
    CK.thr = new T.Group(); CK.thr.position.set(-.42, 1.03, -.3); st.add(CK.thr);
    { const r = box(.02, .14, .02, HM.chrome, 0, .07, 0, CK.thr); r.castShadow = false; }
    box(.07, .05, .1, M.black, 0, .16, -.02, CK.thr); box(.03, .012, .03, glow(0xf0b22e, 1.5), 0, .19, -.04, CK.thr);
    CK.hands.push(box(.075, .07, .1, glove, 0, .165, .05, CK.thr));
  }

  // ---------- the holo projector on the dash and the overlay it throws ----------
  { const pj = new T.Group(); pj.position.set(0, 1.76, -15.58); g.add(pj);
    cyl(.09, .11, .05, bezM, 18, pj).position.y = .025;
    CK.lens = cyl(.05, .05, .012, glow(0x63d3d8, 2.4), 18, pj); CK.lens.position.y = .056;
    const hz = HOLO.Z - pj.position.z, hy = SEAT_EYE_LOCAL.y - pj.position.y - .056;
    const cg = new T.ConeGeometry(1, 1, 4, 1, true); cg.rotateY(Math.PI / 4); cg.translate(0, -.5, 0);
    CK.beam = new T.Mesh(cg, new T.MeshBasicMaterial({ color: 0x63d3d8, transparent: true, opacity: .012, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
    CK.beam.position.set(0, .056, 0); const len = Math.hypot(hz, hy);
    CK.beam.scale.set(HOLO.W * .7, len, HOLO.H * .7); CK.beam.quaternion.setFromUnitVectors(V(0, -1, 0), V(0, hy, hz).normalize()); pj.add(CK.beam);
    // drawn in a 1024x568 layout, stored at 768x426: three quarters of the pixels to upload, still sharp at the hologram's size on screen
    CK.holoTex = canvasTex(768, 426, (c, w, h) => { c.save(); c.scale(w / 1024, h / 568); drawHolo(c, 1024, 568); c.restore(); });
    CK.holo = new T.Mesh(new T.PlaneGeometry(HOLO.W, HOLO.H), new T.MeshBasicMaterial({ map: CK.holoTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide, opacity: .9 }));
    CK.holo.position.set(0, SEAT_EYE_LOCAL.y, HOLO.Z); CK.holo.renderOrder = 6; CK.holo.visible = false; g.add(CK.holo);
  }
})();

// ---------- the screens' keys and pages ----------
const LIFE_CK = {
  camNext() { const i = CAMK.indexOf(CK.camSel); CK.camSel = CAMK[(i + 1) % CAMK.length]; play('click'); camRelabel(); say('Камера: ' + (CK.camSel === 'auto' ? 'авто, по обстановке' : CAMV[CK.camSel].toLowerCase())); },
  ckLight() { CK.light = !CK.light; say(CK.light ? 'Свет в кабине' : 'Кабина в темноте: снаружи лучше видно'); },
  ckLand() { CK.land = !CK.land; say(CK.land ? 'Посадочные огни: авто у станций' : 'Посадочные огни выключены'); },
  'rd:range'() { CK.rdR = (CK.rdR + 1) % 3; play('click'); },
  tgtNext() { if (typeof cmbTarget === 'function') cmbTarget(true); },
};
for (const slot of MFD_ORDER) for (const pg of MFD_PAGES[slot]) LIFE_CK['pg:' + slot + ':' + pg] = () => mfdPage(slot, pg);
for (const slot of MFD_ORDER) LIFE_CK['scr:' + slot] = () => { const P2 = MFD_PAGES[slot], R = CK.mfd[slot]; CK.sel = slot; if (P2.length > 1) mfdPage(slot, P2[(P2.indexOf(R.page) + 1) % P2.length]); else play('click'); };
function mfdPage(slot, pg) {
  const R = CK.mfd[slot]; if (!R || R.page === pg) return; R.page = pg; play('click');
  if (R.cam) R.cam.visible = pg === 'cam';
  R.m.userData.tex.redraw(); R.kc.userData.tex.redraw();
}
// Left Alt + arrows picks a screen, Left Alt + Q / E turns its pages (Star Citizen 4.10.2, rule К-6)
function mfdKey(c) {
  if (!K.AltLeft || P.mode !== 'seat') return false;
  if (c === 'ArrowLeft' || c === 'ArrowRight' || c === 'ArrowUp' || c === 'ArrowDown') {
    CK.sel = c === 'ArrowLeft' ? 'self' : c === 'ArrowRight' ? 'target' : c === 'ArrowUp' ? 'radar' : 'power'; play('click');
    for (const s of MFD_ORDER) CK.mfd[s].m.userData.tex.redraw(); return true;
  }
  if (c === 'KeyQ' || c === 'KeyE') { const P2 = MFD_PAGES[CK.sel], R = CK.mfd[CK.sel], j = P2.indexOf(R.page); mfdPage(CK.sel, P2[(j + (c === 'KeyE' ? 1 : P2.length - 1)) % P2.length]); return true; }
  return false;
}
function camRelabel() { for (const l of CK.camLab) l.userData.tex.redraw(); if (CK.mfd && CK.mfd.target) CK.mfd.target.m.userData.tex.redraw(); }
Object.assign(LIFE, LIFE_CK);
for (const slot of MFD_ORDER) for (const pg of MFD_PAGES[slot]) LIFE_NAME['pg:' + slot + ':' + pg] = () => 'Экран: ' + MFD_NAME[pg].toLowerCase();
for (const slot of MFD_ORDER) LIFE_NAME['scr:' + slot] = () => 'Экран «' + MFD_NAME[CK.mfd[slot].page].toLowerCase() + '»' + (MFD_PAGES[slot].length > 1 ? ': клик листает' : '') + ', ПКМ фокус';
Object.assign(LIFE_NAME, { camNext: () => 'Камера: следующий вид', 'rd:range': () => 'Радар: дальность', tgtNext: () => 'Следующая цель (T)',
  ckLight: () => CK.light ? 'Выключить свет в кабине' : 'Включить свет в кабине', ckLand: () => CK.land ? 'Посадочные огни: выключить' : 'Посадочные огни: включить' });

// ---------- drawing: every screen goes dark without power and shows the boot on the way up ----------
function mfdGate(c, w, h, draw, boot) {
  if (!S.power) { c.fillStyle = '#030303'; c.fillRect(0, 0, w, h); if ((now % 1.6) < .8) { c.fillStyle = '#5a1712'; c.fillRect(w - 22, 12, 9, 9); } return; }
  if (POWER.boot >= 0 && POWER.boot < 3) {
    c.fillStyle = AMB.bg; c.fillRect(0, 0, w, h);
    if (boot) {
      const L = ['К-12 · БОРТОВОЙ КОМПЬЮТЕР', 'реактор ......... 100 %', 'шина А, шина Б .. норма', 'жизнеобесп. ..... норма', 'связь, транспондер норма', 'камеры .......... норма', 'двигатели ...... прогрев'];
      const n = Math.floor(POWER.boot / 3 * (L.length + 1));
      for (let i = 0; i < Math.min(n, L.length); i++) txt(c, L[i], 16, 14 + i * 24, MFM, i === 0 ? AMB.hi : AMB.mid, 500, FM);
    } else { txt(c, 'К-12', w / 2 - 30, h / 2 - 20, 30, AMB.dim, 700); }
    c.fillStyle = AMB.mid; c.fillRect(16, h - 12, (w - 32) * clamp(POWER.boot / 3, 0, 1), 3);
    return;
  }
  c.fillStyle = AMB.bg; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) { c.fillStyle = 'rgba(255,170,80,.018)'; c.fillRect(0, y, w, 1); }
  draw(c, w, h);
}
// the frame every page shares: corner ticks, the slot's small header on the left, a note on the right, and the bottom bar
// with ‹ PAGE › (Drake's «‹ SELF STATUS ›»); the screen picked by Left Alt + arrows has its bar lit
function mfdFrame(c, w, h, slot, page, note) {
  c.strokeStyle = AMB.lo; c.lineWidth = 2;
  for (const [x, y, sx, sy] of [[6, 6, 1, 1], [w - 6, 6, -1, 1], [6, h - 34, 1, -1], [w - 6, h - 34, -1, -1]]) { c.beginPath(); c.moveTo(x, y + sy * 16); c.lineTo(x, y); c.lineTo(x + sx * 16, y); c.stroke(); }
  txt(c, '// ' + ({ self: 'СВОЁ', radar: 'НАВ', target: 'ЦЕЛЬ', power: 'ПИТ' })[slot], 16, 12, MFL, AMB.mid, 600, FM);
  if (note) { c.textAlign = 'right'; txt(c, note + ' //', w - 16, 12, MFL, AMB.mid, 600, FM); c.textAlign = 'left'; }
  const sel = CK.sel === slot, n = MFD_PAGES[slot].length;
  c.fillStyle = sel ? '#3a2208' : '#1a0f05'; c.fillRect(0, h - 28, w, 28); c.fillStyle = sel ? AMB.mid : AMB.dim; c.fillRect(0, h - 28, w, 2);
  fitTxt(c, (n > 1 ? '‹  ' : '') + MFD_NAME[page] + (n > 1 ? '  ›' : ''), w / 2, h - 23, w - 40, MFM, sel ? AMB.hi : AMB.mid, 700, FT, MFL, 'center');
}
function drawMfd(slot, c, w, h) {
  const R = CK.mfd && CK.mfd[slot], page = R ? R.page : MFD_PAGES[slot][0];
  if (page === 'state') return mfdState(c, w, h);
  if (page === 'cargo') return mfdCargo(c, w, h);
  if (page === 'comms') return mfdComms(c, w, h);
  if (page === 'radar') return mfdRadar(c, w, h);
  if (page === 'target') return mfdTarget(c, w, h);
  if (page === 'cam') return mfdCam(c, w, h);
  if (page === 'power') return mfdPower(c, w, h);
}
// a bar with its label on the left and its value on the right, amber; red under a third
function mbar(c, x, y, w, k, lab, val, warnAt = .35) {
  const col = k < warnAt ? AMB.red : AMB.mid;
  txt(c, lab, x, y, MFL, AMB.hi, 600, FT);
  if (val !== undefined) { c.textAlign = 'right'; txt(c, val, x + w, y, MFL, col, 600, FM); c.textAlign = 'left'; }
  c.fillStyle = AMB.dim; c.fillRect(x, y + 20, w, 7); c.fillStyle = col; c.fillRect(x, y + 20, w * clamp(k, 0, 1), 7);
}
// the four number boxes under an outline, as Drake's «2133 2133 23 23»
function mboxes(c, x, y, w, vals) {
  const bw = (w - (vals.length - 1) * 8) / vals.length;
  vals.forEach(([v, bad], i) => { const X = x + i * (bw + 8); c.fillStyle = bad ? '#3a0f08' : '#2a1606'; c.fillRect(X, y, bw, 30); c.strokeStyle = bad ? AMB.red : AMB.mid; c.lineWidth = 2; c.strokeRect(X + 1, y + 1, bw - 2, 28); fitTxt(c, String(v), X + bw / 2, y + 6, bw - 8, MFM, bad ? AMB.red : AMB.hi, 700, FM, MFL, 'center'); });
}
// СВОЁ · СОСТОЯНИЕ: the ship from above in its shield ring, the hull and the modules, the ship's own states as pictograms
function mfdState(c, w, h) {
  const inC = late('CMB') && CMB.on;
  mfdFrame(c, w, h, 'self', 'state', S.clamped ? 'захваты' : inC ? 'бой' : 'полёт');
  const cx = 120, cy = 140, sh = inC ? CMB.shield / 100 : 1;
  // the shield ring: four faces, lit where the last bolts landed
  for (const [f, a] of [['f', -Math.PI / 2], ['r', 0], ['b', Math.PI / 2], ['l', Math.PI]]) {
    const fl = inC ? CMB.face[f] : 0;
    c.strokeStyle = fl > .05 ? AMB.ink : sh <= 0 ? AMB.dim : AMB.mid; c.lineWidth = 6 + fl * 4; c.beginPath(); c.arc(cx, cy, 86, a - .6, a + .6); c.stroke();
  }
  // the hull from above: nose up
  c.strokeStyle = AMB.hi; c.fillStyle = 'rgba(242,155,56,.16)'; c.lineWidth = 2.5; c.beginPath();
  for (const [x, y] of [[0, -62], [16, -40], [20, -10], [30, 0], [30, 40], [20, 56], [-20, 56], [-30, 40], [-30, 0], [-20, -10], [-16, -40]]) c.lineTo(cx + x, cy + y);
  c.closePath(); c.fill(); c.stroke();
  for (const e of [-1, 1]) { const k = clamp(SH.thr, 0, 1); c.fillStyle = S.power ? `rgba(255,196,110,${.3 + k * .7})` : AMB.dim; c.fillRect(cx + e * 34 - 4, cy + 30, 8, 26); }
  // the right column: shield, hull, then the five modules
  const X = 236, BW = w - X - 20;
  if (inC) { mbar(c, X, 40, BW, CMB.shield / 100, 'ЩИТ', Math.round(CMB.shield)); mbar(c, X, 78, BW, CMB.hull / 100, 'КОРПУС', Math.round(CMB.hull)); }
  else { mbar(c, X, 40, BW, S.power ? 1 : 0, 'ПИТАНИЕ', S.power ? 'есть' : 'нет'); mbar(c, X, 78, BW, 1 - SH.ramp, 'РАМПА', SH.ramp > .05 ? 'открыта' : 'закрыта', -1); }
  if (late('MODS')) MOD_KEYS.forEach((k, i) => {
    const m = MODS[k], y = 124 + i * 30;
    txt(c, m.short, X, y, MFL, m.h <= 0 ? AMB.red : AMB.hi, 600, FT);
    c.fillStyle = AMB.dim; c.fillRect(X + 64, y + 6, BW - 116, 7); c.fillStyle = m.h < .35 ? AMB.red : AMB.mid; c.fillRect(X + 64, y + 6, (BW - 116) * m.h, 7);
    c.textAlign = 'right'; txt(c, m.h <= 0 ? 'выбит' : Math.round(m.h * 100) + '%', w - 20, y, MFL, m.h <= 0 ? AMB.red : AMB.mid, 600, FM); c.textAlign = 'left';
  });
  // the boxes: speed, mass, cargo in the hold, the hull
  const sp = S.cor && S.cor.ph === 'travel' ? '—' : Math.round(SH.vel.length());
  mboxes(c, 20, h - 72, 196, [[sp + ' м/с'], [shipMass().toFixed(1).replace('.', ',') + ' т'], [PAL.filter(p => p.where === 'hold').length + '/2', S.clamped && !S.clear]]);
}
// СВОЁ · ГРУЗ: one card per container in the hold, number and state
function mfdCargo(c, w, h) {
  mfdFrame(c, w, h, 'self', 'cargo', shipMass().toFixed(1).replace('.', ',') + ' т');
  const cards = [];
  for (const p of PAL) if (p.where === 'hold') for (const x of p.cs) cards.push([x.id, x.broken ? 'вскрыт' : Math.round(x.cond * 100) + ' %', x.broken || x.cond < .6]);
  for (const b of BACK) if (b.where === 'hold') cards.push(['картриджи', 'обратный груз', false]);
  if (late('LOOT')) for (const l of LOOT) if (l.where === 'ours') cards.push([l.id, 'трофей', false]);
  if (!cards.length) txt(c, 'трюм пуст', 20, 48, MFM, AMB.lo, 600, FT);
  cards.slice(0, 6).forEach(([id, st, bad], i) => {
    const X = 20 + (i % 2) * ((w - 52) / 2 + 12), Y = 40 + Math.floor(i / 2) * 92, CW = (w - 52) / 2;
    c.fillStyle = bad ? '#3a0f08' : '#22130a'; c.fillRect(X, Y, CW, 80); c.fillStyle = bad ? AMB.red : AMB.mid; c.fillRect(X, Y, 5, 80);
    fitTxt(c, id, X + 16, Y + 12, CW - 24, MFB, AMB.hi, 700, FT, MFM); fitTxt(c, st, X + 16, Y + 48, CW - 24, MFM, bad ? AMB.red : AMB.mid, 600, FT, MFL);
  });
}
// СВОЁ · СВЯЗЬ: the radio log, newest at the bottom
function mfdComms(c, w, h) {
  mfdFrame(c, w, h, 'self', 'comms', '121,5');
  const lines = RLOG.slice(-9), rows = [], N = Math.floor((h - 80) / (MFL + 7));
  c.font = '500 ' + MFL + 'px ' + FT;
  for (let i = lines.length - 1; i >= 0 && rows.length < N; i--) {
    const ws = wrapPx(c, lines[i], w - 40);
    for (let j = ws.length - 1; j >= 0 && rows.length < N; j--) rows.unshift([ws[j], i === lines.length - 1 ? AMB.ink : AMB.mid]);
  }
  rows.forEach(([s2, col], i) => txt(c, s2, 20, 40 + i * (MFL + 7), MFL, col, 500, FT));
  if (!lines.length) txt(c, 'эфир пуст', 20, 44, MFM, AMB.lo, 500, FT);
}
// НАВ · РАДАР: the scope (heading up), the target, the corridor; three ranges on its key
const RD_R = [1500, 12000, 50000];
function mfdRadar(c, w, h) {
  const t = navTarget(), cs = corridorState(), range = RD_R[CK.rdR];
  mfdFrame(c, w, h, 'radar', 'radar', range >= 1e4 ? range / 1000 + ' км' : range + ' м');
  const cx = 150, cy = 182, Rr = 128, qi = SHIP.quaternion.clone().invert();
  c.strokeStyle = AMB.dim; c.lineWidth = 2;
  for (const k of [1, .66, .33]) { c.beginPath(); c.arc(cx, cy, Rr * k, 0, 7); c.stroke(); }
  c.beginPath(); c.moveTo(cx - Rr, cy); c.lineTo(cx + Rr, cy); c.moveTo(cx, cy - Rr); c.lineTo(cx, cy + Rr); c.stroke();
  const blip = (p, col, shape) => {
    const d = p.clone().sub(SHIP.position).applyQuaternion(qi); let x = d.x / range * Rr, y = d.z / range * Rr; const L = Math.hypot(x, y);
    const edge = L > Rr; if (edge) { x *= Rr / L; y *= Rr / L; }
    c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 2;
    if (shape === 'd') { c.beginPath(); c.moveTo(cx + x, cy + y - 7); c.lineTo(cx + x + 7, cy + y); c.lineTo(cx + x, cy + y + 7); c.lineTo(cx + x - 7, cy + y); c.closePath(); edge ? c.stroke() : c.fill(); }
    else { c.beginPath(); c.arc(cx + x, cy + y, 5, 0, 7); edge ? c.stroke() : c.fill(); }
  };
  blip(V(0, 9, 0), AMB.mid); blip(PORT_AT, AMB.mid);
  if (late('PIRS')) for (const p of PIRS) if (p.g.visible && p.st !== 'gone') blip(p.pos, p.st === 'disabled' ? AMB.lo : AMB.red, 'o');
  if (t) blip(t.at, AMB.hi, 'd');
  c.fillStyle = AMB.ink; c.beginPath(); c.moveTo(cx, cy - 9); c.lineTo(cx + 6, cy + 6); c.lineTo(cx - 6, cy + 6); c.closePath(); c.fill();
  const X = 300, CW = w - X - 20;
  fitTxt(c, t ? t.name : 'цели нет', X, 44, CW, MFM, t ? AMB.ink : AMB.lo, 600, FT, MFL);
  if (t) { const d = t.at.distanceTo(SHIP.position); fitTxt(c, t.far ? qtFmt(t.far) : d > 2000 ? (d / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(d) + ' м', X, 70, CW, MFB, AMB.hi, 700, FM, MFM); }
  const sp = SH.vel.length();
  fitTxt(c, (S.cor && S.cor.ph === 'travel' ? '—' : sp.toFixed(sp < 10 ? 1 : 0).replace('.', ',')) + ' м/с', X, 112, CW, MFM, AMB.mid, 600, FM, MFL);
  if (S.interdict) { fitTxt(c, 'ПЕРЕХВАТ', X, 146, CW, MFM, AMB.red, 700, FT, MFL); c.fillStyle = AMB.red; c.fillRect(X, 172, CW * S.interdict.charge, 6); }
  else if (S.cor || S.beam) fitTxt(c, S.cor ? 'квант' : 'луч', X, 146, CW, MFM, AMB.hi, 600, FT, MFL);
}
// ЦЕЛЬ · ЦЕЛЬ: the target in a frame with its shield, hull and engine, or Drake's empty «NO TARGET» frame
function mfdTarget(c, w, h) {
  const t = late('CMB') ? CMB.tgt : null, live = t && pirAlive(t);
  mfdFrame(c, w, h, 'target', 'target', live ? (t.st === 'disabled' ? 'дрейф' : 'захват') : '');
  if (!live) {
    c.strokeStyle = AMB.lo; c.lineWidth = 2; c.strokeRect(w / 2 - 110, h / 2 - 54, 220, 70);
    fitTxt(c, 'НЕТ ЦЕЛИ', w / 2, h / 2 - 32, 200, MFM, AMB.mid, 700, FT, MFL, 'center'); return;
  }
  const d = t.pos.distanceTo(SHIP.position);
  fitTxt(c, t.name, 20, 40, w - 160, MFB, AMB.red, 700, FT, MFM);
  c.textAlign = 'right'; txt(c, d > 1500 ? (d / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(d) + ' м', w - 20, 44, MFM, AMB.hi, 600, FM); c.textAlign = 'left';
  // a box outline of the target, turned as it is turned to us
  const cx = 110, cy = 170; c.strokeStyle = AMB.mid; c.lineWidth = 2;
  const q = SHIP.quaternion.clone().invert().multiply(t.g.quaternion), sz = t.r * 4;
  const pts = [[-1, -.5, -2], [1, -.5, -2], [1, .5, -2], [-1, .5, -2], [-1, -.5, 2], [1, -.5, 2], [1, .5, 2], [-1, .5, 2]].map(([x, y, z]) => { const v = V(x, y, z).multiplyScalar(sz).applyQuaternion(q); return [cx + v.x * 1.3, cy - v.y * 1.3 + v.z * .35]; });
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) { c.beginPath(); c.moveTo(pts[a][0], pts[a][1]); c.lineTo(pts[b][0], pts[b][1]); c.stroke(); }
  const X = 230, BW = w - X - 20;
  mbar(c, X, 92, BW, t.sh / t.sh0, 'ЩИТ', Math.round(t.sh));
  mbar(c, X, 134, BW, (t.hp - t.hp0 * .2) / (t.hp0 * .8), 'КОРПУС', Math.max(0, Math.round((t.hp - t.hp0 * .2) / (t.hp0 * .8) * 100)) + '%');
  mbar(c, X, 176, BW, t.sys / t.sys0, 'ДВИГАТЕЛЬ', Math.round(t.sys / t.sys0 * 100) + '%');
  mboxes(c, 20, h - 72, w - 40, [[Math.round(t.sh)], [Math.max(0, Math.round(t.hp))], [Math.round(t.sys)], [Math.round(d)]]);
}
// ЦЕЛЬ · КАМЕРА: the camera plane covers the glass above the bar; the canvas gives the view's name in its corner
function mfdCam(c, w, h) {
  mfdFrame(c, w, h, 'target', 'cam', CAMV[camFeed()] + (CK.camSel === 'auto' ? ' · авто' : ''));
}
// ПИТ · МОЩНОСТЬ: three columns of four pips, the preset, the guns' state and heat (ПВ-033 Б-7)
function mfdPower(c, w, h) {
  const C = late('CMB');
  mfdFrame(c, w, h, 'power', 'power', C ? PW_NAME[C.pw] : '');
  if (!C) return;
  [['w', 'ОРУЖ'], ['s', 'ЩИТ'], ['e', 'ДВИГ']].forEach(([k, n], i) => {
    const X = 40 + i * 110, on = C.pip[k];
    for (let j = 0; j < 4; j++) { c.fillStyle = j < on ? AMB.hi : AMB.dim; c.fillRect(X, 190 - j * 36, 70, 28); }
    fitTxt(c, n, X + 35, 222, 100, MFM, on ? AMB.hi : AMB.lo, 700, FT, MFL, 'center');
  });
  const X = 372, BW = w - X - 20;
  txt(c, 'ОРУЖИЕ', X, 50, MFL, AMB.mid, 600, FT);
  fitTxt(c, !C.armed ? 'ПРЕДОХР.' : C.pip.w <= 0 ? 'НЕТ ПИТ.' : C.hot ? 'ПЕРЕГРЕВ' : 'БОЕВОЕ', X, 72, BW, MFM, C.armed && C.pip.w > 0 ? AMB.red : AMB.hi, 700, FT, MFL);
  mbar(c, X, 110, BW, C.heat, 'НАГРЕВ', Math.round(C.heat * 100) + '%', -1);
  txt(c, 'P · ОРУЖ', X, 160, MFL, AMB.lo, 600, FM); txt(c, '1 2 3 · 4', X, 184, MFL, AMB.lo, 600, FM);
}
// the module panel's face: a caption under each button, a lit frame round each one that is on
function drawModPanel(c, w, h) {
  c.fillStyle = '#16130f'; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(0, 0, w, 3);
  const px = x => (x + MPANEL.W / 2) / MPANEL.W * w, py = y => (MPANEL.H / 2 - y) / MPANEL.H * h;
  for (const [id, name, col, row, i] of MPANEL.BTN) {
    const x = -MPANEL.W / 2 + MPANEL.W * (i + .5) / 5, y = row ? -.026 : .03, on = mpOn(id);
    c.strokeStyle = on ? col : '#3a3530'; c.lineWidth = on ? 4 : 2;
    c.strokeRect(px(x - .0185), py(y + .018), .037 / MPANEL.W * w, .036 / MPANEL.H * h);
    fitTxt(c, name, px(x), py(y - .019) + 3, .04 / MPANEL.W * w, 28, on ? col : '#b8ab98', 700, FT, 16, 'center');
  }
}
function mpOn(id) {
  const C = late('CMB');
  if (id === 'ckLight') return CK.light; if (id === 'ckLand') return CK.land; if (id === 'power') return S.power;
  if (id === 'comm') return S.clamped && !S.clear && S.power;
  if (!C) return false;
  if (id === 'cbArm') return C.armed; if (id === 'cbDrop') return !!C.dropArm || (C.on && C.ph !== 'over');
  if (id.startsWith('cbPw:')) return C.pw === id.slice(5);
  return false;
}
// the buttons light from the state and go in when pressed (a 0.12 s travel); the face is redrawn only when a light changes
function mpTick(dt) {
  if (!CK.mbtn) return;
  // once, after every file has added its actions: a press on a panel button travels and clicks before the action runs
  if (!CK.mwrap) { CK.mwrap = true; for (const [id] of MPANEL.BTN) { const f = LIFE[id]; if (f && CK.mbtn[id].b) LIFE[id] = (...a) => { mpPress(id); return f(...a); }; } }
  let key = '';
  for (const id in CK.mbtn) {
    const B = CK.mbtn[id], on = mpOn(id); key += on ? 1 : 0;
    if (!B.b) continue;
    B.press = Math.max(0, (B.press || 0) - dt / .12);
    B.b.position.z = B.z - .006 * Math.sin(Math.min(1, B.press) * Math.PI);
    B.b.material.emissiveIntensity = on && S.power ? 1.6 : 0;
  }
  if (CK.mbtn.cbArm.cover) CK.mbtn.cbArm.cover.rotation.x = lerp(CK.mbtn.cbArm.cover.rotation.x, late('CMB') && (CMB.guard || CMB.armed) ? -1.9 : 0, 1 - Math.exp(-dt * 18));
  if (key !== CK.mkey) { CK.mkey = key; CK.mface.userData.tex.redraw(); }
}
// a press on the panel: the button travels and clicks, then its action runs
function mpPress(id) { const B = CK.mbtn && CK.mbtn[id]; if (B && B.b) { B.press = 1; play('click'); } }
function wrapPx(c, s, maxW) { const o = []; let l = ''; for (const wd of s.split(' ')) { const t = l ? l + ' ' + wd : wd; if (l && c.measureText(t).width > maxW) { o.push(l); l = wd; } else l = t; } if (l) o.push(l); return o; }

// ---------- three ways to look (rules К-1…К-4) ----------
// Flight: the mouse is the stick. Free look: the right button held or Z toggled; the mouse turns only the head, ±110° to
// the sides, 60° up, 70° down. Interaction: F held in flight; a cursor moves inside 60 % of the frame and turns the head
// when it reaches the edge; what is in arm's reach under it lights up; the left button presses, the wheel zooms the eye
// (field of view 36° → 23° → 14° vertical, that is 60 → 40 → 25° across a 16:9 frame), the right button focuses on what is
// under the cursor (a screen then fills 70 % of the frame). In both modes the ship keeps its course and thrust. Let go and
// the eye comes back to the nose in a quarter second.
const CKV = { z: false, cx: 0, cy: 0, zoom: 0, focus: null, box: null, was: false, fov0: 62 };
const ZOOM_V = [0, 36, 23.1, 14.2], LOOK_LIM = { yaw: 110 * Math.PI / 180, up: 60 * Math.PI / 180, down: -70 * Math.PI / 180 };
function fMode() { return P.mode === 'seat' && flying() && !!K.KeyF; }
function freeLook() { return P.mode === 'seat' && !!(CKV.z || CK.rmb || fMode()); }   // the head is free in both
// the mouse in the seat: the stick, the head, or the cursor
function seatMouse(mx, my) {
  if (fMode()) {
    CKV.focus = null;
    const k = .0016 * (CKV.zoom ? ZOOM_V[CKV.zoom] / CKV.fov0 : 1);
    CKV.cx += mx * k * 1.2; CKV.cy -= my * k * 1.2;
    // the cursor stops at 60 % of the frame; past it the head turns
    const L = .6, ox = CKV.cx - clamp(CKV.cx, -L, L), oy = CKV.cy - clamp(CKV.cy, -L, L);
    CKV.cx = clamp(CKV.cx, -L, L); CKV.cy = clamp(CKV.cy, -L, L);
    if (ox || oy) headTurn(-ox * 1.6, oy * 1.0);
    return true;
  }
  if (freeLook()) { headTurn(-mx * .0022, -my * .0022); return true; }
  if (P.mode === 'seat' && !flying()) { headTurn(-mx * .0022, -my * .0022); return true; }   // on the clamps the head is free
  return false;
}
function headTurn(dy, dp) { P.look.yaw = clamp(P.look.yaw + dy, -LOOK_LIM.yaw, LOOK_LIM.yaw); P.look.pitch = clamp(P.look.pitch + dp, LOOK_LIM.down, LOOK_LIM.up); }
// the wheel in F: zoom by steps
function seatWheel(dy) { if (!fMode()) return false; CKV.zoom = clamp(CKV.zoom + (dy > 0 ? -1 : 1), 0, ZOOM_V.length - 1); play('click'); return true; }
// the right button in F: focus on what is under the cursor
function seatFocus() {
  if (!fMode()) return false;
  const f = pickUnder(); if (!f) return true;
  let o = f.obj; for (let p = o; p; p = p.parent) if (p.userData.screenOf || p === CK.mpanel) { o = p.userData.screenOf || p; break; }
  CKV.focus = o; CKV.cx = CKV.cy = 0; play('click'); return true;
}
// per frame, from placeCamera: where the head goes and how wide the eye is
function seatView(dt) {
  const f = fMode();
  if (CKV.focus && f) {
    // turn to the object; zoom so it fills 70 % of the frame's height
    const c = new T.Box3().setFromObject(CKV.focus), ctr = c.getCenter(V()), sz = c.getSize(V()).length() * .62;
    const e = CKROOT.worldToLocal(ctr.clone()).sub(SEAT_EYE_LOCAL), d = e.length();
    const wy = Math.atan2(-e.x, -e.z), wp = Math.atan2(e.y, Math.hypot(e.x, e.z));
    P.look.yaw = lerp(P.look.yaw, wy, 1 - Math.exp(-dt * 14)); P.look.pitch = lerp(P.look.pitch, wp, 1 - Math.exp(-dt * 14));
    CKV.fovT = clamp(2 * Math.atan(sz / .7 / 2 / d) * 180 / Math.PI, 10, CKV.fov0);
  } else {
    if (!f) CKV.focus = null;
    CKV.fovT = f && CKV.zoom ? ZOOM_V[CKV.zoom] : CKV.fov0;
  }
  if (!f) { CKV.zoom = 0; CKV.cx = lerp(CKV.cx, 0, 1 - Math.exp(-dt * 14)); CKV.cy = lerp(CKV.cy, 0, 1 - Math.exp(-dt * 14)); }
  // the eye's width: 0.2 s from one step to the next
  if (Math.abs(camera.fov - CKV.fovT) > .01) { camera.fov = lerp(camera.fov, CKV.fovT, 1 - Math.exp(-dt * 16)); if (Math.abs(camera.fov - CKV.fovT) < .02) camera.fov = CKV.fovT; camera.updateProjectionMatrix(); }
  // back to the nose in a quarter second once nothing holds the head (flight only: on the clamps the head stays where it is)
  if (flying() && !freeLook()) { const k = 1 - Math.exp(-dt * 12); P.look.yaw = lerp(P.look.yaw, 0, k); P.look.pitch = lerp(P.look.pitch, SEAT_REST, k); }
  // the cursor on the screen and the box round what it would press
  if (!TEST) {
    const cr = $('cross'), on = f;
    if (on !== CKV.was) { CKV.was = on; cr.classList.toggle('fcur', on); if (!on) { cr.style.left = ''; cr.style.top = ''; } }
    if (on) { cr.style.left = (50 + CKV.cx * 50) + '%'; cr.style.top = (50 - CKV.cy * 50) + '%'; }
    const fo = $('focus'); if (on) { fo.style.left = (50 + CKV.cx * 50) + '%'; fo.style.top = 'calc(' + (50 - CKV.cy * 50) + '% + 22px)'; } else if (fo.style.left) { fo.style.left = ''; fo.style.top = ''; }
  }
  if (!CKV.box) { CKV.box = new T.Box3Helper(new T.Box3(), new T.Color(0xffc46e)); CKV.box.material.depthTest = false; CKV.box.material.transparent = true; CKV.box.renderOrder = 998; CKV.box.visible = false; scene.add(CKV.box); }
  const hl = f && FOCUS && FOCUS.obj ? FOCUS.obj : null;
  CKV.box.visible = !!hl;
  if (hl) { CKV.box.box.setFromObject(hl); CKV.box.box.expandByScalar(.004); }
}

// ---------- the hologram ----------
const _hv = V(), _hq = new T.Quaternion();
function holoPt(dirLocal) {     // a ship-local direction from the eye onto the projected plane, in canvas pixels
  if (dirLocal.z > -.02) return null;
  const k = (HOLO.Z - SEAT_EYE_LOCAL.z) / dirLocal.z;
  return [512 + dirLocal.x * k / HOLO.W * 1024, 284 - dirLocal.y * k / HOLO.H * 568];
}
// the hologram: four elements only, all big enough to read at a glance (the Dead Space rule: the interface lives in the world,
// so it must stay sparse). 1) the status line on top: the radio while someone speaks, else the task. 2) the reticle: the nose
// and the velocity ring. 3) the target diamond with its distance. 4) the speed block on the left (speed, vertical speed).
// Text is fitted with measureText and never drops under HF px on this 1024-wide canvas (see the note over MF).
function fitTxt(c, s, x, y, maxW, size, col, wt = 600, font = FT, min = 40, align = 'left') {
  let f = size; c.font = wt + ' ' + f + 'px ' + font;
  while (f > min && c.measureText(s).width > maxW) { f -= 2; c.font = wt + ' ' + f + 'px ' + font; }
  if (c.measureText(s).width > maxW) { const n = Math.max(4, Math.floor(s.length * maxW / c.measureText(s).width) - 1); s = s.slice(0, n) + '…'; }
  c.fillStyle = col; c.textBaseline = 'top'; c.textAlign = align; c.fillText(s, x, y); c.textAlign = 'left'; return f;
}
function holoStatus() {
  if (COMMS.cur) return { s: WHO[COMMS.cur.who] + ': ' + COMMS.cur.text, col: '#f0b22e' };
  if (S.interdict) return cmbHolo();
  if (S.beam) return { s: 'ЛУЧ ПОРТА ВЕДЁТ · руки с ручки', col: '#7fd8a0' };
  const o = objective(); return { s: o.t, col: '#63d3d8' };
}
// what the hologram shows, rounded to what can be seen: equal keys draw equal frames
function holoKey() {
  let st; try { st = holoStatus(); } catch (err) { st = { s: '' }; }
  const q = SHIP.quaternion.clone().invert(), lv = SH.vel.clone().applyQuaternion(q), t = navTarget();
  const d = t ? t.at.clone().sub(SHIP.localToWorld(SEAT_EYE.clone())).applyQuaternion(q).normalize() : null;
  const r = (x, k = 100) => Math.round(x * k);
  return [st.s, st.col, cmbOn(), S.clamped, S.cor && S.cor.ph, r(lv.x, 4), r(lv.y, 4), r(lv.z, 4), t ? Math.round(t.far || t.at.distanceTo(SHIP.position)) : '', d ? [r(d.x), r(d.y), r(d.z)].join() : '', S.where].join('|');
}
function drawHolo(c, w, h) {
  c.clearRect(0, 0, w, h);
  const A = '#63d3d8', Am = 'rgba(99,211,216,.6)', Y = '#f0b22e';
  // in a fight the visor (06j) carries the radio as its own band low in the frame: the holo's line would sit on top of it
  if (cmbOn()) return;
  // 1) the status line: two rows at most, on a dark cut-out so nothing crosses the letters
  { let st; try { st = holoStatus(); } catch (err) { st = { s: '', col: A }; }   // the first draw runs while the HUD module is still loading
    c.font = '600 ' + HF + 'px ' + FT; const words = st.s.split(' '), rows = []; let l = '';
    for (const wd of words) { const t = l ? l + ' ' + wd : wd; if (c.measureText(t).width > 940 && l) { rows.push(l); l = wd; } else l = t; } rows.push(l);
    const n = Math.min(2, rows.length); c.fillStyle = 'rgba(4,10,14,.55)'; c.fillRect(24, 14, 976, 20 + n * (HF + 8));
    for (let i = 0; i < n; i++) fitTxt(c, rows[i] + (i === 1 && rows.length > 2 ? '…' : ''), 512, 24 + i * (HF + 8), 960, HF, st.col, 600, FT, HF, 'center'); }
  if (cmbOn()) return;   // in a fight the visor (06j) carries the brackets, the lead and the bars: the holo keeps only its status line
  const qi = SHIP.quaternion.clone().invert();
  if (S.clamped) {   // on the clamps: only the ship's state and the reticle
    fitTxt(c, 'К-12 · НА ЗАХВАТАХ', 512, 300, 900, HF, A, 700, FM, HF, 'center');
    c.strokeStyle = A; c.lineWidth = 4; c.beginPath(); c.moveTo(512 - 34, 240); c.lineTo(512 + 34, 240); c.moveTo(512, 240 - 34); c.lineTo(512, 240 + 34); c.stroke();
    return;
  }
  // 2) the reticle: the nose, and the velocity ring where the ship is really going
  c.strokeStyle = A; c.lineWidth = 4; c.beginPath(); c.moveTo(512 - 40, 284); c.lineTo(512 - 14, 284); c.moveTo(512 + 14, 284); c.lineTo(512 + 40, 284); c.moveTo(512, 284 - 14); c.lineTo(512, 284 - 30); c.stroke();
  const lv = _hv.copy(SH.vel).applyQuaternion(qi);
  if (lv.length() > .8) {
    const p = holoPt(lv.clone().normalize());
    if (p && Math.abs(p[0] - 512) < 480 && Math.abs(p[1] - 284) < 230) { c.lineWidth = 3; c.beginPath(); c.arc(p[0], p[1], 14, 0, 7); c.moveTo(p[0] - 28, p[1]); c.lineTo(p[0] - 14, p[1]); c.moveTo(p[0] + 14, p[1]); c.lineTo(p[0] + 28, p[1]); c.moveTo(p[0], p[1] - 14); c.lineTo(p[0], p[1] - 26); c.stroke(); }
    else if (lv.z > 0) fitTxt(c, 'ЗАДНИЙ ХОД', 512, 330, 520, HF, Y, 700, FT, HF, 'center');
  }
  // 3) the target: a diamond on it with its distance, or an arrow on the edge
  const t = navTarget();
  if (t) {
    const d = t.at.clone().sub(SHIP.localToWorld(SEAT_EYE.clone())).applyQuaternion(qi), dist = t.at.distanceTo(SHIP.position);
    const p = holoPt(d.clone().normalize()), dt = t.far ? qtFmt(t.far) : dist > 2000 ? (dist / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(dist) + ' м';
    c.strokeStyle = Y; c.fillStyle = Y; c.lineWidth = 4;
    if (p && Math.abs(p[0] - 512) < 420 && Math.abs(p[1] - 284) < 200) {
      c.beginPath(); c.moveTo(p[0], p[1] - 20); c.lineTo(p[0] + 20, p[1]); c.lineTo(p[0], p[1] + 20); c.lineTo(p[0] - 20, p[1]); c.closePath(); c.stroke();
      fitTxt(c, dt, p[0] + 28, p[1] - 30, 320, HF, Y, 700, FM, HF);
    } else {
      const a = Math.atan2(-d.y, d.x), ex = 512 + Math.cos(a) * 300, ey = 300 + Math.sin(a) * 150;
      c.save(); c.translate(ex, ey); c.rotate(a); c.beginPath(); c.moveTo(24, 0); c.lineTo(-12, -16); c.lineTo(-12, 16); c.closePath(); c.fill(); c.restore();
      fitTxt(c, dt, ex, ey + 24, 320, HF, Y, 700, FM, HF, 'center');
    }
  }
  // 4) the speed block: speed in big digits, vertical speed under it (amber near a pad when it is fast)
  const sp = S.cor && S.cor.ph === 'travel' ? '—' : SH.vel.length().toFixed(0);
  c.fillStyle = 'rgba(4,10,14,.5)'; c.fillRect(24, 360, 300, 190);
  fitTxt(c, sp + ' м/с', 40, 370, 270, Math.round(HF * 1.3), A, 700, FM, HF);
  const vy = (lv.y >= 0 ? '↑ ' : '↓ ') + Math.abs(lv.y).toFixed(1).replace('.', ',');
  fitTxt(c, vy, 40, 456, 270, HF, Math.abs(lv.y) > 4 && S.where !== 'space' ? Y : Am, 600, FM, HF);
}

// ---------- per frame: moving parts, redraws, the overlay, the lean ----------
function cockpitTick(dt) {
  CK.t += dt;
  const seat = P.mode === 'seat', near = seat || camera.position.distanceTo(SHIP.localToWorld(V(0, 2.5, -14).add(CK_OFF))) < 6;
  // stick and throttle follow the input; the gloves only exist with a pilot in the seat
  CK.stick.rotation.set(-STICK.y * .32, 0, -STICK.x * .32);
  CK.thr.rotation.x = .35 - clamp(SH.thr, 0, 1) * .75;
  for (const hnd of CK.hands) hnd.visible = seat;
  { const k = S.power ? clamp(POWER.k, 0, 1) : 0; CK.pools.forEach(l => { l.intensity = 4.2 * k; }); }
  mpTick(dt);
  CK.lens.material.color.set(S.power ? 0x63d3d8 : 0x0c1416).multiplyScalar(S.power ? 2 + Math.sin(CK.t * 9) * .3 : 1);
  // the hologram: on with power once the computer is up, only with someone in the seat
  const on = seat && S.power && POWER.k > .95 && !FOOT.wristOn;   // the wristband's panel (06n) takes its place while it is up
  CK.holo.visible = on; CK.beam.visible = on;
  if (on) {
    { const k = CK.t * 7.3; CK.holo.material.opacity = .84 + .05 * Math.sin(k) * Math.sin(k * 2.71) - (Math.sin(CK.t * .9) > .995 ? .35 : 0); }   // flicker from game time: the same tick gives the same frame
    if ((CK.ts -= dt) <= 0) { CK.ts = .05; const k = holoKey(); if (k !== CK.holoK) { CK.holoK = k; CK.holoTex.redraw(); } }   // redrawn only when what it shows has changed
  }
  // the screens: the radar and the target often, the others less often, nothing when nobody's near
  if (near && (CK.tr = (CK.tr || 0) - dt) <= 0) {
    CK.tr = .12; CK.n = (CK.n || 0) + 1;
    CK.mfd.radar.m.userData.tex.redraw(); CK.mfd.target.m.userData.tex.redraw();
    if (CK.n % 2 === 0 || cmbOn()) { CK.mfd.self.m.userData.tex.redraw(); CK.mfd.power.m.userData.tex.redraw(); }
  }
  const f = camFeed();
  if (f !== CK.feed) { CK.feed = f; CK.mfd.target.m.userData.tex.redraw(); }
  // the lean: the body lags behind the ship's acceleration, a few centimetres
  const lv = SH.vel.clone().applyQuaternion(SHIP.quaternion.clone().invert());
  if (CK.pv && dt > 0 && seat && !S.clamped) {
    const a = lv.clone().sub(CK.pv).divideScalar(dt);
    const want = V(clamp(-a.x * .004, -.05, .05), clamp(-a.y * .003, -.04, .04), clamp(-a.z * .003, -.05, .05));
    CK.lean.lerp(want, 1 - Math.exp(-dt * 4));
  } else CK.lean.multiplyScalar(Math.exp(-dt * 4));
  CK.pv = lv;
}

// ---------- toggle snap: the lever holds against the detent, then snaps over and bounces back 8% ----------
// 90 ms in all; it passes the middle at ~37 ms, and the click is scheduled for exactly that moment
const SW_T = .09, SW_P = 2.25, SW_C = 1.5;
function swCurve(x) { x = Math.pow(clamp(x, 0, 1), SW_P); return 1 + (SW_C + 1) * (x - 1) ** 3 + SW_C * (x - 1) ** 2; }
const SW_MID = (() => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (swCurve(m) < .5) lo = m; else hi = m; } return hi * SW_T; })();
function swFlip(s, to, sound) {
  if (!s) return;
  s.from = s.k; s.to = to; s.t0 = now * 1000;
  if (sound) play('switch', s.lev.getWorldPosition(V()), SW_MID);
}
function swAt(s, ms) { if (s.t0 === undefined) return s.k; const u = swCurve((ms - s.t0) / 1000 / SW_T); return s.from + (s.to - s.from) * u; }
