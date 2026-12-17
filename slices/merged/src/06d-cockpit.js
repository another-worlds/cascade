// ================= the cockpit, prototype 2 =================
// Built after Star Citizen's medium freighters: the pilot sits in a glass nose; four screens stand in one tight arc in front
// of the seat (left: ship and radio pages, centre: flight and cargo, right: one camera with a view selector); every switch
// is on one strip at the console lip in front of the pilot; a real stick and throttle on the armrests; the flight overlay is
// a hologram that a projector on the dash throws into the air in front of the seat.
const CK = { scr: [], holo: null, beam: null, light: true, land: true, rmb: false, lean: V(), pv: null, t: 0, ts: 0, feed: '', sw: {}, camSel: 'auto', page: 'auto', pageNow: 'ship', radioN: 0, radioT: -99 };
// Text size, decided Dec 17 on Лёша's word that the text was too big at Full HD (not yet seen by him). On a 1920x1080 screen
// the browser shows the stage about 800 px tall (the page caps it at 820). There a letter's body height (descender to
// ascender) is about 22 px for the seated eye at rest and never under 18 px, XAG 101's floor for PC, when looking down at
// the side screens. A screen canvas pixel is ~0.79 frame px at rest and ~0.63 looking down; a hologram pixel ~0.47.
const MF = 28;   // the smallest letter on a cockpit screen, in canvas px (see the note over mfdHead)
const HF = 48;   // the hologram's letter, in px on its 1024x568 canvas: about 23 px in that frame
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
function freeLook() { return !!(K.KeyZ || CK.rmb || (K.KeyF && flying())); }   // F held in flight: look around to reach the weapons panel (06j)
function holoOn() { return !!(CK.holo && CK.holo.visible); }

(function buildCockpit() {
  const g = SHIP, D = (x, y, z) => V(x, y, z);
  const bezM = std({ color: 0x15191d, metalness: .5, roughness: .5 }), keyM = std({ color: 0x262b31, metalness: .4, roughness: .6 });
  // one display unit: a housing with soft keys under the glass, a coloured group strip on top, the screen. The housing sits
  // on a short arm that goes down into the console, so nothing floats and nothing pokes through anything.
  function unit(w, h, pos, rotY, rotX, group, col, draw, px = 512) {
    const py = Math.round(px * h / w);
    const u = new T.Group(); u.position.copy(pos); u.rotation.set(rotX, rotY, 0, 'YXZ'); g.add(u);
    box(w + .06, h + .1, .05, bezM, 0, -.012, -.03, u);                                 // housing
    box(w + .03, h + .07, .012, keyM, 0, -.012, -.011, u);                              // inner lip
    box(w + .02, .012, .012, glow(new T.Color(col).getHex(), 1.8), 0, h / 2 + .03, -.002, u);
    u.keys = [];
    for (let i = 0; i < 5; i++) u.keys.push(box(.07, .022, .016, keyM, -w / 2 + w * (i + .5) / 5, -h / 2 - .036, .0, u));
    { const arm = box(.06, .16, .05, bezM, 0, -h / 2 - .1, -.05, u); arm.castShadow = false; }
    let m;
    if (draw) { m = screen(u, w, h, px, py, draw, D(0, 0, .002), 0); m.userData.group = group; CK.scr.push(m); }
    else { m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: 0x050708, toneMapped: false })); m.position.z = .002; u.add(m); }
    m.userData.unit = u; u.userData.screenOf = m;
    return { u, m };
  }
  const look = (p, k = 1) => { const e = SEAT_EYE.clone().sub(p); return [Math.atan2(e.x, e.z) * k, -Math.atan2(e.y, Math.hypot(e.x, e.z))]; };
  const place = (p) => { const [ry, rx] = look(p); return [p, ry, rx]; };
  // four screens in one tight arc in front of the pilot, as in Star Citizen's medium ships: everything is within a glance,
  // nothing sits out at the canopy sides. Each is 80 cm from the eye, 38 by 24 cm, and faces it.
  const W = .34, H = .22, R = .7, PITCH = 40 * Math.PI / 180;   // islands under the glass, as on the Hercules bridge concept: tops 27+ degrees under the eye
  const at = (yawDeg) => { const a = yawDeg * Math.PI / 180, hd = R * Math.cos(PITCH); return D(SEAT_EYE.x - hd * Math.sin(a), SEAT_EYE.y - R * Math.sin(PITCH), SEAT_EYE.z - hd * Math.cos(a)); };
  CK.units = {};
  // the console that carries them: a low shelf that continues the dash toward the pilot, with a sloped switch strip at its lip
  { const shelfM = std({ color: 0x1a1f24, metalness: .55, roughness: .42 });
    const sh = slab(-1.0, 1.0, 2.08, 2.17, -15.0, -14.43, shelfM); sh.castShadow = false;
    const lip = slab(-1.0, 1.0, 2.13, 2.19, -14.47, -14.42, HM.trim); lip.castShadow = false;
    const st = slab(-.98, .98, 2.165, 2.172, -14.95, -14.48, std({ color: 0x23292f, metalness: .35, roughness: .6 })); st.castShadow = false;
    // a thin warm light line under the lip: the console glows a little at night
    const ln = slab(-.95, .95, 2.075, 2.085, -14.44, -14.43, glow(0xffc77a, 1.2)); ln.castShadow = false; CK.lipLight = ln;
  }
  { const [p, ry, rx] = place(at(52)); const r = unit(W, H, p, ry, rx, 'ship', '#63d3d8', (c, w, h) => mfdGate(c, w, h, drawLeftMfd)); CK.ship = CK.radio = r.m; CK.units.left = r.u; }
  { const [p, ry, rx] = place(at(17.5)); const r = unit(W, H, p, ry, rx, 'mission', '#f0b22e', (c, w, h) => mfdGate(c, w, h, drawNav, true)); CK.nav = r.m; CK.units.nav = r.u; }
  { const [p, ry, rx] = place(at(-17.5)); const r = unit(W, H, p, ry, rx, 'mission', '#f0b22e', (c, w, h) => mfdGate(c, w, h, drawCargoMfd)); CK.cargo = r.m; CK.units.cargo = r.u; }
  // the one camera screen, with a view selector on its soft keys
  SH.mfd = []; CK.camLab = [];
  { const [p, ry, rx] = place(at(-52)); const r = unit(W, H, p, ry, rx, 'cams', '#e2574c', null); CK.units.cam = r.u;
    SH.mfd.push(r.m); r.m.userData.pick = 'camNext';
    const lab = screen(r.u, W, .066, 512, 100, (c, w, h) => { const f = camFeed(); c.fillStyle = 'rgba(20,12,12,.82)'; c.fillRect(0, 0, w, h); fitTxt(c, CAMV[f] + (CK.camSel === 'auto' ? ' · авто' : ''), w / 2, (h - MF) / 2 - 2, w - 24, MF, '#f08a7a', 700, FT, MF, 'center'); }, D(0, H / 2 - .033, .004), 0);
    CK.camLab.push(lab);
    const keys = screen(r.u, W, .022, 512, 24, (c, w, h) => { c.fillStyle = '#0b0f13'; c.fillRect(0, 0, w, h); CAMK.forEach((k, i) => keyIcon(c, k, w * (i + .5) / 5, h / 2, h * .8, CK.camSel === k ? '#e2574c' : '#9aa6ad')); }, D(0, -H / 2 - .06, .004), 0);
    CK.camLab.push(keys);
    r.u.keys.forEach((k, i) => { k.userData.pick = 'cam:' + CAMK[i]; });
    if (!TEST) { const rec = lamp(r.u, W / 2 - .02, H / 2 - .02, .006, 0xe2574c, .04, 3); blinkers.push({ b: rec, per: 1.2, ph: 0 }); }
  }
  // screens are light sources: their pixels go 2.4 times past white in the HDR frame, so bloom gives each a halo, and a small
  // pool lamp over each pair throws their colour onto the console under them (cyan on the left pair, amber on the right)
  [CK.ship, CK.nav, CK.cargo, ...SH.mfd].forEach(m => m.material.color.setScalar(2.4));
  CK.pools = [[34.75, 0x7fd8e0], [-34.75, 0xffc98a]].map(([yaw, c]) => { const l = new T.PointLight(c, 0, .9, 2); const p = at(yaw); l.position.set(p.x * .9, p.y - .07, SEAT_EYE.z + (p.z - SEAT_EYE.z) * .8); g.add(l); return l; });
  // the left screen's keys: ship page, radio page, auto
  { const u = CK.units.left; ['ship', 'radio', 'auto', 'mods', null].forEach((k, i) => { if (k) u.keys[i].userData.pick = 'pg:' + k; });
    CK.camLab.push(screen(u, W, .022, 512, 24, (c, w, h) => { c.fillStyle = '#0b0f13'; c.fillRect(0, 0, w, h); ['ship', 'radio', 'auto', 'mods'].forEach((k, i) => keyIcon(c, k, w * (i + .5) / 5, h / 2, h * .8, CK.page === k ? '#63d3d8' : '#9aa6ad')); }, D(0, -H / 2 - .06, .004), 0));
  }

  // ---------- the switch strip on the console lip: every physical control is in front of the pilot ----------
  // left to right: dispatcher call, cabin light, landing lights, a block of annunciator lamps, the guarded power switch.
  // it sits just under the screen islands (70 degrees under the eye, half a metre away), on a bracket from the console shelf;
  // 70 cm wide, so its ends stay under the centre screens and never cross the side ones
  { const o = new T.Group(); o.position.set(0, 2.2, -14.27); const [ry, rx] = look(o.position); o.rotation.set(rx, 0, 0, 'YXZ'); g.add(o); CK.strip = o;
    { const br = slab(-.06, .06, 1.98, 2.16, -14.43, -14.35, bezM); br.castShadow = false; }
    box(.7, .15, .02, bezM, 0, 0, -.012, o); box(.7, .006, .006, glow(0x63d3d8, 1.4), 0, .076, -.002, o);
    // every caption and the annunciator lamps are painted on one face plate (one texture, one draw), redrawn when a lamp changes
    const CAPS = [], LAMPN = ['ШИНА А', 'ШИНА Б', 'ЖО', 'ТРАНСП.', 'ЗАХВАТЫ', 'РАМПА'];
    const cap = (txtS, x, col = '#e8e2d4') => CAPS.push([txtS, x, col]);
    CK.lit = [0, 0, 0, 0, 0, 0];
    CK.face = screen(o, .7, .15, 896, 192, (c, w, h) => {
      const px = (x) => (x + .35) / .7 * w, py = (y) => (.075 - y) / .15 * h;
      c.fillStyle = '#12171c'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(0, 0, w, 3);
      for (const [t, x, col] of CAPS) fitTxt(c, t, px(x), py(-.055) + 7, 136, 17, col, 600, FM, 11, 'center');
      LAMPN.forEach((n, i) => {
        const x = .04 + (i % 3) * .062, y = i < 3 ? .035 : -.012, on = CK.lit[i];
        const col = i < 2 ? '#7fd8a0' : i < 4 ? '#63d3d8' : '#f0b22e';
        c.fillStyle = on ? col : '#2a1f1a'; c.fillRect(px(x - .027), py(y + .015), .054 / .7 * w, .03 / .15 * h);
        if (on) { c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(px(x - .027), py(y + .015), .054 / .7 * w, 3); }
        fitTxt(c, n, px(x), py(y) + 5, .05 / .7 * w, 13, on ? '#0b0f13' : '#8a949b', 700, FM, 9, 'center');
      });
    }, D(0, 0, .0006), 0);
    CK.face.material.color.setScalar(1.5);
    const mkSw = (id, x, name) => {
      const s = new T.Group(); s.position.set(x, .012, .0); o.add(s);
      box(.06, .06, .016, keyM, 0, 0, -.004, s);
      const lev = new T.Group(); s.add(lev); box(.014, .014, .055, HM.chrome, 0, 0, .028, lev); box(.022, .022, .016, HM.red, 0, 0, .056, lev);
      cap(name, x);
      const hit = box(.13, .12, .12, HM.off, 0, 0, .04, s); hit.userData.pick = id;
      CK.sw[id] = { lev, k: 1, to: 1 };
    };
    // the dispatcher call and the power switch are the ship's own props (02s): bring them onto the strip
    const cb = SH.props.comm; o.add(cb); cb.position.set(-.29, .012, .012); cb.rotation.set(Math.PI / 2, 0, 0); cb.scale.setScalar(.7); cap('ДИСПЕТЧЕР', -.29, '#f0b22e');
    mkSw('ckLight', -.175, 'СВЕТ'); mkSw('ckLand', -.065, 'ОГНИ');
    const pw = SH.props.power; o.add(pw); pw.position.set(.29, -.01, .012); pw.rotation.set(Math.PI / 2 - .25, 0, 0); pw.scale.setScalar(.7); cap('ПИТАНИЕ', .29, '#f08a7a');
    CK.face.userData.tex.redraw();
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
    const hz = HOLO.Z - pj.position.z, hy = SEAT_EYE.y - pj.position.y - .056;
    const cg = new T.ConeGeometry(1, 1, 4, 1, true); cg.rotateY(Math.PI / 4); cg.translate(0, -.5, 0);
    CK.beam = new T.Mesh(cg, new T.MeshBasicMaterial({ color: 0x63d3d8, transparent: true, opacity: .012, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
    CK.beam.position.set(0, .056, 0); const len = Math.hypot(hz, hy);
    CK.beam.scale.set(HOLO.W * .7, len, HOLO.H * .7); CK.beam.quaternion.setFromUnitVectors(V(0, -1, 0), V(0, hy, hz).normalize()); pj.add(CK.beam);
    // drawn in a 1024x568 layout, stored at 768x426: three quarters of the pixels to upload, still sharp at the hologram's size on screen
    CK.holoTex = canvasTex(768, 426, (c, w, h) => { c.save(); c.scale(w / 1024, h / 568); drawHolo(c, 1024, 568); c.restore(); });
    CK.holo = new T.Mesh(new T.PlaneGeometry(HOLO.W, HOLO.H), new T.MeshBasicMaterial({ map: CK.holoTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide, opacity: .9 }));
    CK.holo.position.set(0, SEAT_EYE.y, HOLO.Z); CK.holo.renderOrder = 6; CK.holo.visible = false; g.add(CK.holo);
  }
})();

function drawLeftMfd(c, w, h) { return CK.pageNow === 'radio' ? drawRadioMfd(c, w, h) : CK.pageNow === 'mods' ? drawModsMfd(c, w, h) : drawShipMfd(c, w, h); }
const LIFE_CK = {
  camNext() { const i = CAMK.indexOf(CK.camSel); CK.camSel = CAMK[(i + 1) % CAMK.length]; play('click'); camRelabel(); },
  pgSet(k) { CK.page = k; play('click'); camRelabel(); },
  ckLight() { CK.light = !CK.light; swFlip(CK.sw.ckLight, CK.light ? 1 : 0, true); say(CK.light ? 'Свет в кабине' : 'Кабина в темноте: снаружи лучше видно'); },
  ckLand() { CK.land = !CK.land; swFlip(CK.sw.ckLand, CK.land ? 1 : 0, true); say(CK.land ? 'Посадочные огни: авто у станций' : 'Посадочные огни выключены'); },
};
for (const k of CAMK) LIFE_CK['cam:' + k] = () => { CK.camSel = k; play('click'); camRelabel(); say('Камера: ' + (k === 'auto' ? 'авто, по обстановке' : CAMV[k].toLowerCase())); };
for (const k of ['ship', 'radio', 'auto', 'mods']) LIFE_CK['pg:' + k] = () => LIFE_CK.pgSet(k);
function camRelabel() { for (const l of CK.camLab) l.userData.tex.redraw(); }
Object.assign(LIFE, LIFE_CK);
for (const k of CAMK) LIFE_NAME['cam:' + k] = () => 'Камера: ' + CAMKN[k].toLowerCase();
Object.assign(LIFE_NAME, { camNext: () => 'Камера: следующий вид', 'pg:ship': () => 'Экран: корабль', 'pg:radio': () => 'Экран: связь', 'pg:auto': () => 'Экран: авто', 'pg:mods': () => 'Экран: модули корабля' });
Object.assign(LIFE_NAME, { ckLight: () => CK.light ? 'Выключить свет в кабине' : 'Включить свет в кабине', ckLand: () => CK.land ? 'Посадочные огни: выключить' : 'Посадочные огни: включить' });

// ---------- drawing: every screen goes dark without power and shows the boot on the way up ----------
function mfdGate(c, w, h, draw, boot) {
  if (!S.power) { c.fillStyle = '#030405'; c.fillRect(0, 0, w, h); if ((now % 1.6) < .8) { c.fillStyle = '#5a1712'; c.fillRect(w - 22, 12, 9, 9); } return; }
  if (POWER.boot >= 0 && POWER.boot < 3) {
    c.fillStyle = '#05080c'; c.fillRect(0, 0, w, h);
    if (boot) {
      const L = ['К-12 · БОРТОВОЙ КОМПЬЮТЕР', 'реактор ......... 100 %', 'шина А, шина Б .. норма', 'жизнеобесп. ..... норма', 'связь, транспондер норма', 'камеры .......... норма', 'двигатели ...... прогрев'];
      const n = Math.floor(POWER.boot / 3 * (L.length + 1));
      for (let i = 0; i < Math.min(n, L.length); i++) txt(c, L[i], 18, 14 + i * 28, 20, i === 0 ? '#6DB3C0' : '#B7C2CA', 500, FM);
    } else { txt(c, 'К-12', w / 2 - 40, h / 2 - 30, 40, '#2b4a52', 700); }
    c.fillStyle = '#6DB3C0'; c.fillRect(18, h - 14, (w - 36) * clamp(POWER.boot / 3, 0, 1), 4);
    return;
  }
  c.fillStyle = '#060a0e'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) { c.fillStyle = 'rgba(255,255,255,.016)'; c.fillRect(0, y, w, 1); }
  draw(c, w, h);
}
// Screen type: nothing on a screen is smaller than MF px on its 512x331 canvas. The screens are 34 cm wide, about 70 cm from
// the eye, so MF px letters come out at a body height of about 22 px on a Full HD screen (see the note over MF). A pilot reads a
// screen at a glance: few words per line, colour first; the details live on the holo and in the radio log.
function mfdHead(c, w, title, right, col) {
  c.fillStyle = col; c.fillRect(0, 0, w, 5);
  c.font = '700 ' + MF + 'px ' + FT; const tw = c.measureText(title).width;
  txt(c, title, 14, 8, MF, col, 700, FT);
  if (right) { c.font = '600 ' + MF + 'px ' + FT; if (c.measureText(right).width < w - tw - 44) { c.textAlign = 'right'; txt(c, right, w - 14, 8, MF, '#9aa6ad', 600, FT); c.textAlign = 'left'; } }
  c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(0, MF + 16, w, 2);
}
// left wing, front: a top-down schematic of K-12 and a block of pictograms (colour first, no small words)
function drawShipMfd(c, w, h) {
  mfdHead(c, w, 'К-12', S.clamped ? 'захваты' : 'полёт', '#63d3d8');
  const ok = '#7fd8a0', warn = '#f0b22e', off = '#3b4650', bad = '#f08a4b';
  // the hull, nose up: cockpit, habitat, hold with two sled slots, ramp; engines on the sides
  const X = 30, Y = MF + 26, s = 8.4, px = x => X + 72 + x * s, py = z => Y + (z + 16) * s;
  c.strokeStyle = '#6fa3ab'; c.lineWidth = 2;
  const r = (x0, x1, z0, z1, fill) => { c.fillStyle = fill; c.fillRect(px(x0), py(z0), (x1 - x0) * s, (z1 - z0) * s); c.strokeRect(px(x0), py(z0), (x1 - x0) * s, (z1 - z0) * s); };
  r(-2.6, 2.6, -16, -11.6, '#0f2a30'); r(-3.3, 3.3, -11.3, -2.3, '#0d1c22'); r(-3.9, 3.9, -2.1, 12, '#0b151b');
  for (const [i, sx] of [-1.75, 1.75].entries()) {
    const full = PAL.some(p => p.where === 'hold' && p.slot === i) || BACK.some(b => b.where === 'hold' && b.slot === i);
    c.fillStyle = full ? '#3f9a7c' : '#16222a'; c.fillRect(px(sx - 1.05), py(3.2), 2.1 * s, 4.6 * s);
  }
  const ramp = SH.ramp; c.fillStyle = ramp > .05 ? warn : off; c.fillRect(px(-2.2), py(12.2), 4.4 * s, Math.max(2, ramp * 3.2 * s));
  SH.doors.forEach(d => { c.fillStyle = d.open > .5 ? ok : '#6fa3ab'; c.fillRect(px(-.75), py(d.z) - 2, 1.5 * s, 4); });
  if (SH.roofA > .05) { c.strokeStyle = warn; c.setLineDash([5, 4]); c.strokeRect(px(-3.6), py(-1.5), 7.2 * s, 13 * s); c.setLineDash([]); }
  for (const e of [-1, 1]) { const k = clamp(SH.thr, 0, 1); c.fillStyle = S.power ? `rgba(127,200,255,${.25 + k * .75})` : off; c.fillRect(px(e * 5.6) - 6, py(10), 12, 3.8 * s); }
  if (S.clamped) { c.fillStyle = warn; for (const [x, z] of [[-3.4, -8], [3.4, -8], [-3.4, 8], [3.4, 8]]) { c.beginPath(); c.arc(px(x), py(z), 5, 0, 7); c.fill(); } }
  // the pictograms: power, life support, ramp, clamps, cabin light, radio
  const icons = [
    [S.power ? ok : bad, (x, y) => { c.beginPath(); c.moveTo(x + 6, y - 22); c.lineTo(x - 11, y + 3); c.lineTo(x + 1, y + 3); c.lineTo(x - 6, y + 23); c.lineTo(x + 13, y - 5); c.lineTo(x + 1, y - 5); c.closePath(); c.fill(); }],
    [S.power ? ok : warn, (x, y) => { c.beginPath(); c.arc(x, y, 20, 0, 7); c.stroke(); for (let i = 0; i < 3; i++) { const a = now * 3 + i * 2.1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18); c.stroke(); } }],
    [ramp > .05 ? warn : ok, (x, y) => { c.beginPath(); c.moveTo(x - 22, y + 18); c.lineTo(x + 22, y + 18); c.lineTo(x + 22, y + 18 - 36 * (1 - ramp)); c.closePath(); c.fill(); }],
    [S.clamped ? warn : ok, (x, y) => { c.strokeRect(x - 18, y - 18, 36, 36); if (S.clamped) { c.beginPath(); c.moveTo(x - 18, y); c.lineTo(x + 18, y); c.stroke(); } }],
    [CK.light ? ok : off, (x, y) => { c.beginPath(); c.arc(x, y - 4, 15, Math.PI, 0); c.lineTo(x + 9, y + 15); c.lineTo(x - 9, y + 15); c.closePath(); c.fill(); }],
    [S.power ? ok : off, (x, y) => { for (let i = 1; i < 4; i++) { c.beginPath(); c.arc(x - 14, y + 12, i * 11, -1.1, -.2); c.stroke(); } }],
  ];
  icons.forEach(([col, f], i) => {
    const x = 266 + (i % 2) * 120, y = MF + 28 + Math.floor(i / 2) * 82;
    c.fillStyle = '#0d151b'; c.fillRect(x, y, 110, 74);
    c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 4; f(x + 55, y + 37);
  });
}
// wrap words into lines no wider than maxW at the current font
function wrapPx(c, s, maxW) { const o = []; let l = ''; for (const wd of s.split(' ')) { const t = l ? l + ' ' + wd : wd; if (l && c.measureText(t).width > maxW) { o.push(l); l = wd; } else l = t; } if (l) o.push(l); return o; }
// left wing, side: the radio log, newest at the bottom, in big type (the whole exchange is also on the holo while it is spoken)
function drawRadioMfd(c, w, h) {
  mfdHead(c, w, 'СВЯЗЬ', '121,5', '#63d3d8');
  const lines = RLOG.slice(-6), rows = [], R = Math.floor((h - MF - 34) / (MF + 8));
  c.font = '500 ' + MF + 'px ' + FT;
  for (let i = lines.length - 1; i >= 0 && rows.length < R; i--) {
    const [who, ...rest] = lines[i].split(': '), ws = wrapPx(c, rest.join(': ') || who, w - 28);
    for (let j = ws.length - 1; j >= 0 && rows.length < R; j--) rows.unshift([ws[j], i === lines.length - 1 ? '#e8eef2' : '#7d8a96']);
  }
  rows.forEach(([s2, col], i) => txt(c, s2, 14, MF + 26 + i * (MF + 8), MF, col, 500, FT));
  if (!lines.length) txt(c, 'эфир пуст', 14, MF + 30, MF, '#4b5a64', 500, FT);
}
// centre left: the scope, the target, the corridor
function drawNav(c, w, h) {
  const t = navTarget(), cs = corridorState();
  mfdHead(c, w, 'НАВИГАЦИЯ', '', '#f0b22e');
  const cx = 96, cy = 160, R = 78, qi = SHIP.quaternion.clone().invert();
  const far = S.where === 'space' || S.cor, range = far ? 12000 : 1500;
  c.strokeStyle = '#1f3a42'; c.lineWidth = 2;
  for (const k of [1, .66, .33]) { c.beginPath(); c.arc(cx, cy, R * k, 0, 7); c.stroke(); }
  c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();
  const blip = (p, col, shape) => {
    const d = p.clone().sub(SHIP.position).applyQuaternion(qi); let x = d.x / range * R, y = d.z / range * R; const L = Math.hypot(x, y);
    const edge = L > R; if (edge) { x *= R / L; y *= R / L; }
    c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 2.5;
    if (shape === 'd') { c.beginPath(); c.moveTo(cx + x, cy + y - 9); c.lineTo(cx + x + 9, cy + y); c.lineTo(cx + x, cy + y + 9); c.lineTo(cx + x - 9, cy + y); c.closePath(); edge ? c.stroke() : c.fill(); }
    else { c.beginPath(); c.arc(cx + x, cy + y, 6, 0, 7); edge ? c.stroke() : c.fill(); }
  };
  blip(V(0, 9, 0), '#63d3d8'); blip(PORT_AT, '#63d3d8');
  for (const p of PIRS) if (p.g.visible && p.st !== 'gone') blip(p.pos, p.st === 'disabled' ? '#9aa6ad' : '#e2574c', 'o');
  if (t) blip(t.at, '#f0b22e', 'd');
  c.fillStyle = '#F3F1EC'; c.beginPath(); c.moveTo(cx, cy - 11); c.lineTo(cx + 8, cy + 8); c.lineTo(cx - 8, cy + 8); c.closePath(); c.fill();
  // the right column: target, distance, speed; under the scope, the corridor or the beam when one holds the ship
  const X = 196, CW = w - X - 12;
  fitTxt(c, t ? t.name : 'цели нет', X, MF + 24, CW, MF, t ? '#F3F1EC' : '#6b7883', 600, FT, MF);
  if (t) { const d = t.at.distanceTo(SHIP.position); fitTxt(c, d > 2000 ? (d / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(d) + ' м', X, MF * 2 + 32, CW, MF, '#f0b22e', 700, FT, MF); }
  const sp = SH.vel.length();
  if (S.interdict) { fitTxt(c, 'ПЕРЕХВАТ', X, MF * 3 + 40, CW, MF, '#e2574c', 700, FT, MF); c.fillStyle = '#e2574c'; c.fillRect(X, MF * 4 + 46, CW * S.interdict.charge, 8); }
  else fitTxt(c, (S.cor && S.cor.ph === 'travel' ? '—' : sp.toFixed(sp < 10 ? 1 : 0).replace('.', ',')) + ' м/с', X, MF * 3 + 40, CW, MF, '#B7C2CA', 600, FT, MF);
  if (S.cor || S.beam) fitTxt(c, S.cor ? 'коридор' : 'луч', X, MF * 4 + 48, CW, MF, cs.col || '#f0b22e', 600, FT, MF);
}
// centre right: the containers in the hold, one card each: number and state, nothing smaller
function drawCargoMfd(c, w, h) {
  const m = shipMass();
  mfdHead(c, w, 'ГРУЗ', m.toFixed(1).replace('.', ',') + ' т', '#f0b22e');
  const cargo = PAL.filter(p => p.where === 'hold'), CH = (h - MF - 30) / 2 - 6;
  let i = 0;
  const card = () => { const X = 10 + (i % 2) * 248, Y = MF + 24 + Math.floor(i / 2) * (CH + 8); i++; return [X, Y]; };
  for (const p of cargo) for (const x of p.cs) {
    if (i >= 4) break;
    const [X, Y] = card(), col = x.broken ? '#f08a4b' : x.cond > .95 ? '#7fd8a0' : x.cond > .6 ? '#f0b22e' : '#f08a4b';
    c.fillStyle = x.broken ? '#40201a' : x.cond > .95 ? '#16302a' : x.cond > .6 ? '#35301a' : '#40201a'; c.fillRect(X, Y, 240, CH);
    c.fillStyle = col; c.fillRect(X, Y, 7, CH);
    fitTxt(c, x.id, X + 18, Y + 6, 214, MF, '#F3F1EC', 700, FT, MF);
    fitTxt(c, x.broken ? 'вскрыт' : Math.round(x.cond * 100) + ' %', X + 18, Y + MF + 6, 214, MF, col, 600, FT, MF);
  }
  for (const b of BACK) if (b.where === 'hold' && i < 4) { const [X, Y] = card(); c.fillStyle = '#18242c'; c.fillRect(X, Y, 240, CH); fitTxt(c, 'картриджи', X + 14, Y + 6, 220, MF, '#B7C2CA', 600, FT, MF); }
  if (!i) txt(c, 'трюм пуст', 14, MF + 30, MF, '#4b5a64', 600, FT);
}
// soft-key pictograms: the keys under a screen carry pictures, not words (a word big enough to read from the seat does not fit a key)
function keyIcon(c, k, x, y, s, col) {
  c.strokeStyle = c.fillStyle = col; c.lineWidth = Math.max(2, s * .12); c.beginPath();
  if (k === 'hold') { c.strokeRect(x - s * .5, y - s * .35, s, s * .7); c.moveTo(x - s * .5, y); c.lineTo(x + s * .5, y); c.stroke(); }
  else if (k === 'belly') { c.moveTo(x - s * .55, y - s * .2); c.lineTo(x + s * .55, y - s * .2); c.stroke(); c.beginPath(); c.moveTo(x, y - s * .1); c.lineTo(x - s * .3, y + s * .3); c.lineTo(x + s * .3, y + s * .3); c.closePath(); c.fill(); }
  else if (k === 'rear') { c.moveTo(x + s * .5, y); c.lineTo(x - s * .3, y); c.stroke(); c.beginPath(); c.moveTo(x - s * .55, y); c.lineTo(x - s * .2, y - s * .3); c.lineTo(x - s * .2, y + s * .3); c.closePath(); c.fill(); }
  else if (k === 'escort') { c.moveTo(x, y - s * .45); c.lineTo(x + s * .45, y + s * .35); c.lineTo(x, y + s * .15); c.lineTo(x - s * .45, y + s * .35); c.closePath(); c.fill(); }
  else if (k === 'auto') { c.arc(x, y, s * .36, -2.6, 1.9); c.stroke(); c.beginPath(); const a = 1.9, ex = x + Math.cos(a) * s * .36, ey = y + Math.sin(a) * s * .36; c.moveTo(ex - s * .2, ey - s * .02); c.lineTo(ex + s * .08, ey - s * .22); c.lineTo(ex + s * .12, ey + s * .12); c.closePath(); c.fill(); }
  else if (k === 'ship') { c.moveTo(x, y - s * .5); c.lineTo(x + s * .3, y - s * .1); c.lineTo(x + s * .3, y + s * .45); c.lineTo(x - s * .3, y + s * .45); c.lineTo(x - s * .3, y - s * .1); c.closePath(); c.stroke(); }
  else if (k === 'mods') { c.strokeRect(x - s * .4, y - s * .3, s * .8, s * .6); c.moveTo(x - s * .4, y); c.lineTo(x + s * .4, y); c.moveTo(x, y - s * .3); c.lineTo(x, y + s * .3); c.stroke(); }
  else if (k === 'radio') { for (let i = 1; i < 4; i++) { c.beginPath(); c.arc(x - s * .4, y + s * .3, i * s * .22, -1.2, -.15); c.stroke(); } }
}

// ---------- the hologram ----------
const _hv = V(), _hq = new T.Quaternion();
function holoPt(dirLocal) {     // a ship-local direction from the eye onto the projected plane, in canvas pixels
  if (dirLocal.z > -.02) return null;
  const k = (HOLO.Z - SEAT_EYE.z) / dirLocal.z;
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
  return [st.s, st.col, cmbOn(), S.clamped, S.cor && S.cor.ph, r(lv.x, 4), r(lv.y, 4), r(lv.z, 4), t ? Math.round(t.at.distanceTo(SHIP.position)) : '', d ? [r(d.x), r(d.y), r(d.z)].join() : '', S.where].join('|');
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
    const p = holoPt(d.clone().normalize()), dt = dist > 2000 ? (dist / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(dist) + ' м';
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
  const seat = P.mode === 'seat', near = seat || camera.position.distanceTo(SHIP.localToWorld(V(0, 2.5, -14))) < 6;
  // stick and throttle follow the input; the gloves only exist with a pilot in the seat
  CK.stick.rotation.set(-STICK.y * .32, 0, -STICK.x * .32);
  CK.thr.rotation.x = .35 - clamp(SH.thr, 0, 1) * .75;
  for (const hnd of CK.hands) hnd.visible = seat;
  for (const id in CK.sw) { const s = CK.sw[id], on = id === 'ckLight' ? CK.light : CK.land; if (s.to !== (on ? 1 : 0)) swFlip(s, on ? 1 : 0); s.k = swAt(s, now * 1000); s.lev.rotation.x = -.5 + s.k; }
  const up = S.power && POWER.k > .9, lit = [S.power, S.power, up, up, up && S.clamped, up && SH.ramp > .05];
  { const k = S.power ? clamp(POWER.k, 0, 1) : 0; CK.pools.forEach((l, i) => { l.intensity = (i ? 3.4 : 5.6) * k; }); }
  if (lit.some((v, i) => !!v !== !!CK.lit[i])) { CK.lit = lit.map(v => v ? 1 : 0); CK.face.userData.tex.redraw(); }
  // the left screen: the radio page comes up by itself for a few seconds after a new line, unless a page is pinned
  if (RLOG.length !== CK.radioN) { CK.radioN = RLOG.length; CK.radioT = CK.t; }
  const pg = CK.page !== 'auto' ? CK.page : CMB.on ? 'mods' : CK.t - CK.radioT < 9 ? 'radio' : 'ship';
  if (pg !== CK.pageNow) { CK.pageNow = pg; CK.ship.userData.tex.redraw(); }
  CK.lens.material.color.set(S.power ? 0x63d3d8 : 0x0c1416).multiplyScalar(S.power ? 2 + Math.sin(CK.t * 9) * .3 : 1);
  // the hologram: on with power once the computer is up, only with someone in the seat
  const on = seat && S.power && POWER.k > .95;
  CK.holo.visible = on; CK.beam.visible = on;
  if (on) {
    { const k = CK.t * 7.3; CK.holo.material.opacity = .84 + .05 * Math.sin(k) * Math.sin(k * 2.71) - (Math.sin(CK.t * .9) > .995 ? .35 : 0); }   // flicker from game time: the same tick gives the same frame
    if ((CK.ts -= dt) <= 0) { CK.ts = .05; const k = holoKey(); if (k !== CK.holoK) { CK.holoK = k; CK.holoTex.redraw(); } }   // redrawn only when what it shows has changed
  }
  // the screens: the centre pair often, the wings less often, nothing when nobody's near
  if (near && (CK.tr = (CK.tr || 0) - dt) <= 0) {
    CK.tr = .12; CK.n = (CK.n || 0) + 1;
    CK.nav.userData.tex.redraw(); CK.cargo.userData.tex.redraw();
    if (CK.n % 3 === 0 || (CMB.on && CK.pageNow === 'mods')) CK.ship.userData.tex.redraw();
  }
  const f = camFeed();
  if (f !== CK.feed) { CK.feed = f; CK.camLab[0].userData.tex.redraw(); }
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
