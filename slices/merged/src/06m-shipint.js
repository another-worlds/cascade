// ================= wave 2: the ship inside — light groups, the airlock cycle, the engineering bay, a lived-in hold =================
// Research (cascade/merged-ship/research/2026-12-17-ship-hangar-beauty-tactile.md), techniques by number (Т№):
//   Т11 light states normal / low power / emergency, Т19 fuse and relay boxes you fix by hand and standard modules that
//   slide out, Т20 a working hold (racks, nets, tie-downs, a hoist), Т21/Т22 home details in the cabin and the galley,
//   Т18 an airlock with a cycle, Т25 buttons, levers and doors with travel and a little overshoot, Т26 a sound on each.
// Loads after 06j (combat), reads MODS / WEAR there and never writes to them.

// ---------- light groups (Т11) ----------
// Every interior light belongs to a zone: 'hab' (the living deck, z < -2) or 'hold' (z >= -2). Lit materials and point lights
// keep their base colour; the tick scales colour (not intensity: 07-hud sets the hold light's intensity each frame, and the
// light pool in 06h copies colour from its source).
const LG = { mode: 'normal', force: null, flick: 0, k: { hab: 1, hold: 1 }, mats: [], lights: [], red: [], redL: [], log: [] };
(() => {
  SHIP.updateMatrixWorld(true);
  const bb = new T.Box3(), c = V(), hsl = {}, clones = new Map(), seen = new Set();
  const zoneOf = z => z >= -2 ? 'hold' : 'hab';
  SHIP.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || !o.material || !o.material.isMeshBasicMaterial || o.material.map || o.material.visible === false || o.material.transparent) return;
    if (o.userData.cb || o.userData.pick) return;
    bb.setFromObject(o); bb.getCenter(c); SHIP.worldToLocal(c);
    if (Math.abs(c.x) > 3.7 || c.y < 1.2 || c.y > 5.7 || c.z < -12.2 || c.z > 12) return;   // the cockpit has its own light (CK.light)
    const col = o.material.color; col.getHSL(hsl);
    if (Math.max(col.r, col.g, col.b) < 1.2) return;                                          // a status LED, not a light
    const zone = zoneOf(c.z), key = o.material.uuid + zone;
    let m = clones.get(key);
    if (!m) { const used = [...clones.keys()].some(k => k.startsWith(o.material.uuid)); m = used ? o.material.clone() : o.material; clones.set(key, m); }
    if (m !== o.material) o.material = m;
    if (!seen.has(m)) { seen.add(m); LG.mats.push({ m, base: m.color.clone(), zone }); }
  });
  SHIP.traverse(o => { if (!o.isPointLight || o === (SH.al && SH.al.light)) return; const p = o.position; if (Math.abs(p.x) > 4 || p.z < -12.2 || p.z > 12.5) return;
    LG.lights.push({ l: o, base: o.color.clone(), zone: zoneOf(p.z) }); });
  // emergency: red lamps along the corridor ceiling and the hold walls, two red fill lights, dark until needed
  const rl = (x, y, z) => { const s = lamp(SHIP, x, y, z, 0xff2a14, .55, 0); s.userData.cb = 1; LG.red.push({ s, z }); };
  for (let z = -10.6; z <= -2.8; z += 1.95) rl(0, 3.84, z);
  for (const s of [-1, 1]) for (let z = -1; z <= 11; z += 3) rl(s * 3.86, 3.0, z);
  for (const [z, d] of [[-6.5, 8], [5, 14]]) { const l = new T.PointLight(0xff3018, 0, d, 1.6); l.position.set(0, z < 0 ? 3.5 : 5, z); SHIP.add(l); LG.redL.push({ l, zone: zoneOf(z) }); }
})();
// what the mode is: emergency when the combat model says life support is under half or the main engine (the reactor feed) is
// down, low on shore power (the ship asleep), normal otherwise; LG.force overrides (tests, the debug hook)
function lgWant() {
  if (LG.force) return LG.force;
  const M_ = typeof MODS !== 'undefined' ? MODS : null;
  if (M_ && ((M_.life && M_.life.h < .5) || (M_.engine && M_.engine.h < .2))) return 'emergency';
  return S.power ? 'normal' : 'low';
}
const LG_K = { normal: { warm: 1, red: 0 }, low: { warm: .62, red: 0 }, emergency: { warm: .1, red: 1 } };
function lgTick(dt) {
  const want = lgWant();
  if (want !== LG.mode) {
    LG.log.push({ from: LG.mode, to: want, at: now }); LG.mode = want; LG.flick = .7; SHIPVIS.light = want;
    if (want === 'emergency') { play('warn'); say('Аварийное освещение: жизнеобеспечение или питание повреждены'); }
    else play('switch');
  }
  LG.flick = Math.max(0, LG.flick - dt);
  const K = LG_K[LG.mode], fl = LG.flick > 0 ? ((now * 23) % 1 < .45 ? .15 : 1) : 1;   // a short stutter on every change
  for (const z of ['hab', 'hold']) {
    const relay = ENG.relay ? ENG.relay[z === 'hold' ? 0 : 1] : null;
    const rk = relay ? (relay.on ? [.1, .45, .75, 1][relay.fuses.filter(f => f.ok).length] : 0) : 1;
    LG.k[z] = K.warm * rk * fl;
  }
  SHIPVIS.lightK = LG.k.hab;
  for (const e of LG.mats) e.m.color.copy(e.base).multiplyScalar(Math.max(.04, LG.k[e.zone]));
  for (const e of LG.lights) e.l.color.copy(e.base).multiplyScalar(LG.k[e.zone]);
  const redK = Math.max(K.red, ...['hab', 'hold'].map(z => LG.k[z] < .3 ? 1 : 0)) * (.55 + .45 * Math.sin(now * 3.1));   // a slow red pulse
  for (const r of LG.red) r.s.material.color.set(0xff2a14).multiplyScalar(redK * (LG.k[r.z >= -2 ? 'hold' : 'hab'] < .3 || K.red ? 3 : 0));
  for (const r of LG.redL) r.l.intensity = (LG.k[r.zone] < .3 || K.red ? 1 : 0) * redK * 1.4;
}

// ---------- the airlock (Т18, Т25) ----------
// States: 'in' (pressurised, the inner door opens by itself for a walking person), 'depress' (the inner door shuts, 4 s of
// pumping, the beacon turns), 'out' (the outer hatch pushed out and slid aft), 'press' (the hatch closes, 4 s of air).
// The outer hatch never counts as a walkable door: there is no EVA in this slice, the hatch opens on the hangar air or on
// space and you look out. Boarding (wave 3) can drive the same states through alCycle().
const AL = { st: 'in', t: 0, p: 101, btnK: [0, 0], log: [] };
function alCycle(src) {
  const A = SH.al; if (!A) return false;
  if (AL.st === 'depress' || AL.st === 'press') { play('deny'); if (src !== 'auto') say('Шлюз в цикле, подожди'); return false; }
  AL.st = AL.st === 'in' ? 'depress' : 'press'; AL.t = 0; AL.log.push({ st: AL.st, at: now });
  play('click'); play('warn', SHIP.localToWorld(V(-2.1, 2.3, -6.2).add(AL_OFF)));
  if (src !== 'auto') say(AL.st === 'depress' ? 'Шлюз 1: сброс давления, наружный люк откроется через 5 с' : 'Шлюз 1: люк закрывается, наддув');
  return true;
}
function alDraw(c, w, h) {
  c.fillStyle = '#14181c'; c.fillRect(0, 0, w, h);
  const st = AL.st, col = st === 'in' ? '#7fd8a0' : st === 'out' ? '#e2574c' : '#f0a060';
  c.fillStyle = col; c.fillRect(0, 0, w, 8);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e9e4d8'; c.font = '700 34px ' + FT;
  c.fillText({ in: 'ГЕРМЕТИЧНО', depress: 'СБРОС...', out: 'ЛЮК ОТКРЫТ', press: 'НАДДУВ...' }[st], w / 2, 42);
  c.font = '500 30px ' + FM; c.fillStyle = col; c.fillText(Math.round(AL.p) + ' кПа', w / 2, 90);
  c.fillStyle = '#2a3036'; c.fillRect(24, 118, w - 48, 16); c.fillStyle = col; c.fillRect(24, 118, (w - 48) * AL.p / 101, 16);
  c.font = '500 24px ' + FT; c.fillStyle = '#9aa4ae'; c.fillText(st === 'in' ? 'КНОПКА · ВЫХОД' : st === 'out' ? 'КНОПКА · ЗАКРЫТЬ' : 'ЖДИ', w / 2, 164);
}
(() => { if (!SH.al) return; for (const p of SH.al.panels) { p.scr.userData.tex.userData.draw = alDraw; p.scr.userData.tex.redraw(); } })();
const _alp = V();
function alTick(dt) {
  const A = SH.al; if (!A) return;
  AL.t += dt; const prev = AL.st;
  if (AL.st === 'depress') {
    if (AL.t > .8) AL.p = Math.max(0, 101 * (1 - smooth(clamp((AL.t - .8) / 3.6, 0, 1))));
    if (AL.t >= 4.6) { AL.st = 'out'; AL.t = 0; AL.log.push({ st: 'out', at: now }); play('clunk', SHIP.localToWorld(V(-3.5, 2.3, -6.2).add(AL_OFF))); play('door', SHIP.localToWorld(V(-3.5, 2.3, -6.2).add(AL_OFF))); }
  } else if (AL.st === 'press') {
    if (AL.t > 1.6) AL.p = 101 * smooth(clamp((AL.t - 1.6) / 3, 0, 1));
    if (AL.t >= 4.8) { AL.st = 'in'; AL.t = 0; AL.p = 101; AL.log.push({ st: 'in', at: now }); play('chime'); }
  }
  if (AL.st !== prev || ((now * 6) | 0) !== AL.lastDraw) { AL.lastDraw = (now * 6) | 0; for (const p of A.panels) p.scr.userData.tex.redraw(); }
  // the inner door: open for a walking person near it, only while the lock holds air
  const lp = P.mode === 'walk' ? SHIP.worldToLocal(_alp.copy(P.pos)).sub(AL_OFF) : null;   // in the lock's frame (ALROOT)
  const near = lp && Math.abs(lp.x + .8) < 1.5 && Math.abs(lp.z + 6.175) < 1.4 && lp.y > .6 && lp.y < 2.6;
  const want = AL.st === 'in' && near ? 1 : 0;
  if (want !== A.want) { A.want = want; if (A.inner.open > .02 || want) play('door', SHIP.localToWorld(V(-.8, 2.2, -6.175).add(AL_OFF))); }
  A.inner.open = clamp(A.inner.open + (want ? 1 : -1) * dt * 2.4, 0, 1);
  { const k = smooth(A.inner.open); for (const l of A.inner.leaves) l.position.z = l.userData.z + l.userData.dir * .56 * k; }
  // the outer hatch: out by .66 m (clear of the EVA collar), then aft by 1.2 m; closing runs it back the same way
  const tgt = AL.st === 'out' ? 1 : 0;
  A.outer.k = clamp((A.outer.k || 0) + Math.sign(tgt - (A.outer.k || 0)) * dt / 1.5, 0, 1);
  { const k = A.outer.k, a = smooth(clamp(k / .4, 0, 1)), b = smooth(clamp((k - .4) / .6, 0, 1));
    A.outer.g.position.set(-3.52 - .66 * a, 2.27, -6.175 + 1.2 * b); A.wheel.rotation.x = -k * 5; }
  A.outer.open = 0;   // never walkable (see above)
  // the beacon turns while the lock is not sealed, the room goes amber, then red when open
  const busy = AL.st !== 'in';
  A.beacon.rotation.y += dt * (busy ? 7 : 0);
  A.beaconCap.material.color.set(0xff3a1a).multiplyScalar(busy ? 2.4 : .25);
  A.beaconLamp.material.color.set(0xff3a1a).multiplyScalar(busy ? 2.2 * (.5 + .5 * Math.sin(A.beacon.rotation.y * 2)) : 0);
  A.light.color.set(AL.st === 'out' ? 0xff4020 : busy ? 0xff8030 : 0xff9a60);
  A.light.intensity = (busy ? 1.1 : .55) * Math.max(.25, LG.k.hab);
  A.panels.forEach((p, i) => { AL.btnK[i] = Math.max(0, AL.btnK[i] - dt * 3.5); p.btn.position.z = .03 - .022 * Math.sin(Math.min(1, AL.btnK[i]) * Math.PI); });
}

// ---------- the engineering bay (Т19), aft in the hold, both walls, z 8.35..11.65 ----------
// Five standard modules in racks, the same five the combat model tracks (MODS in 06j): main engine МД-40 and shield ГЩ-2 to
// port, life support ЖО-3 and the two gun power blocks to starboard. Click one: it unlatches and slides out 30 cm with a little
// overshoot; click again: it slides home and latches. Purely physical for now: the swap itself (a spare from the hold, health
// back to full) waits for the combat owner. Between the port modules, the relay box: relay А feeds the hold lights, relay Б
// the living deck; three fuses each. A hit on life support or the engine blows a fuse in Б or А; you pull the dead one and a
// spare goes in (click). A relay lever cuts its whole zone.
const ENG = { mods: [], relay: null, wearSeen: 0 };
// built in the old ship's coordinates inside ENGROOT; on the K-12 v2 ENGROOT carries the whole room of racks into the upper deck's
// engineering, aft of the coolers, either side of the power plant (06o, the move of the lived-in things, 18.12)
const ENG_OFF = V2ON ? V(0, 6.86, 15.6) : V(0, 0, 0);
const ENGROOT = new T.Group(); ENGROOT.position.copy(ENG_OFF); ENGROOT.userData.v2keep = 1; SHIP.add(ENGROOT);
const engP = v => v.add(ENG_OFF);   // a point of the racks in the ship's frame
(() => {
  const g = ENGROOT;
  const red = std({ color: 0xa8322a, roughness: .5, metalness: .25 }), body = std({ color: 0x5b636b, metalness: .6, roughness: .45 }), face = std({ color: 0x2e3439, metalness: .5, roughness: .5 });
  const frame = [], rails = [], backs = [];
  for (const s of [-1, 1]) {
    const xf = s * 3.37, xb = s * 3.88;
    backs.push([SXU, sxM(s * 3.885, 2.13, 10, .03, 1.74, 3.3)]);
    for (const z of [8.35, 9.45, 10.55, 11.65]) frame.push([SXU, sxM(s * 3.62, 2.13, z, .5, 1.74, .06)]);
    for (const y of [1.3, 2.98]) rails.push([SXU, sxM(s * 3.62, y, 10, .52, .08, 3.36)]);
  }
  sxMerge(backs, M.dark, g); sxMerge(frame, M.steel, g); sxMerge(rails, red, g);   // red rails: the engineering zone's colour
  for (const b of [{ x0: 3.3, x1: 3.95, y0: 1.24, y1: 3.05, z0: 8.3, z1: 11.7 }, { x0: -3.95, x1: -3.3, y0: 1.24, y1: 3.05, z0: 8.3, z1: 11.7 }]) (V2ON ? V2.sol : SOL).push(V2ON ? { x0: b.x0, x1: b.x1, y0: b.y0 + ENG_OFF.y, y1: b.y1 + ENG_OFF.y, z0: b.z0 + ENG_OFF.z, z1: b.z1 + ENG_OFF.z } : b);
  for (const [s, z] of [[-1, 10], [1, 10]]) screen(g, 1.5, .2, 384, 52, (c, w, h) => label(c, w, h, 'МАШИННОЕ · СМЕННЫЕ МОДУЛИ', { size: 28, bg: '#a8322a', fg: '#f4efe4', font: FT }), V(s * 3.345, 3.13, z), -s * Math.PI / 2);
  const DEF = [['engine', -1, 8.9, 'МД-40', 'ГЛАВНЫЙ ДВИГАТЕЛЬ'], ['shield', -1, 10.0, 'ГЩ-2', 'ГЕНЕРАТОР ЩИТА'],
    ['life', 1, 8.9, 'ЖО-3', 'ЖИЗНЕОБЕСПЕЧЕНИЕ'], ['gunL', 1, 10.0, 'ОП-Л', 'ОРУДИЕ ЛЕВОЕ · ПИТАНИЕ'], ['gunR', 1, 11.1, 'ОП-П', 'ОРУДИЕ ПРАВОЕ · ПИТАНИЕ']];
  for (const [id, s, z, code, name] of DEF) {
    const m = new T.Group(); m.position.set(s * 3.64, 2.1, z); m.userData.cb = 1; g.add(m);
    box(.47, .68, .94, body, 0, 0, 0, m);
    // the standard size: two guide ribs, a pull handle on two standoffs; one mesh per module
    sxMerge([[SXU, sxM(0, -.25, 0, .5, .05, .96)], [SXU, sxM(0, .25, 0, .5, .05, .96)], [SXC, sxM(-s * .27, -.05, 0, .018, .44, .018, Math.PI / 2)],
      [SXU, sxM(-s * .25, -.05, -.2, .05, .03, .03)], [SXU, sxM(-s * .25, -.05, .2, .05, .03, .03)]], HM.chrome, m, false);
    const scr = screen(m, .58, .22, 256, 98, (c, w, h) => { const md = typeof MODS !== 'undefined' && MODS[id], hh = md ? clamp(md.h, 0, 1) : 1, col = hh > .6 ? '#7fd8a0' : hh > .3 ? '#f0b22e' : '#e2574c';
      c.fillStyle = '#14181c'; c.fillRect(0, 0, w, h); c.textBaseline = 'middle'; c.textAlign = 'left';
      c.fillStyle = '#e9e4d8'; c.font = '700 34px ' + FT; c.fillText(code, 10, 26); c.font = '500 22px ' + FT; c.fillStyle = '#9aa4ae'; c.fillText(name, 10, 60);
      c.textAlign = 'right'; c.font = '700 30px ' + FM; c.fillStyle = col; c.fillText(Math.round(hh * 100) + '%', w - 10, 26); c.fillRect(10, 82, (w - 20) * hh, 8); }, V(-s * .24, .18, 0), -s * Math.PI / 2);
    const led = box(.02, .05, .05, glow(0x7fd8a0, 2.2), -s * .24, -.24, .36, m); led.userData.cb = 1;
    const hit = box(.5, .7, .96, HM.off, -s * .02, 0, 0, m); hit.userData.pick = 'mod:' + id;
    ENG.mods.push({ id, s, g: m, x0: s * 3.64, out: 0, want: 0, t: 1, scr, led, lastH: -1 });
  }
  // the relay box: z 10.6..11.6 on the port rack
  const rb = new T.Group(); rb.position.set(-3.64, 2.1, 11.1); g.add(rb);
  box(.44, .84, .96, face, 0, 0, 0, rb);
  sxMerge([0, 1, 2].flatMap(i => [-.24, .24].map(dz => [SXC, sxM(.225, -.02 - i * .13, dz, .034, .015, .034, 0, 0, Math.PI / 2)])), M.steel, rb, false);   // the fuse holders' rings
  screen(rb, .9, .12, 384, 52, (c, w, h) => { c.fillStyle = '#14181c'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9e4d8'; c.font = '700 28px ' + FT; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText('РЕЛЕ А · ТРЮМ', w * .27, h / 2 + 1); c.fillText('РЕЛЕ Б · ЖИЛОЙ', w * .74, h / 2 + 1); }, V(.225, .35, 0), Math.PI / 2);
  ENG.relay = [-.24, .24].map((dz, k) => {
    const lever = new T.Group(); lever.position.set(.24, .2, dz); lever.userData.cb = 1; rb.add(lever);
    box(.03, .03, .12, M.steel, 0, 0, 0, lever); const arm = box(.03, .14, .03, HM.red, .03, .07, 0, lever); arm.userData.cb = 1;
    { const h = box(.08, .18, .16, HM.off, .04, .05, 0, lever); h.userData.pick = 'relay:' + k; }
    const fuses = [0, 1, 2].map(i => {
      const fg = new T.Group(); fg.position.set(.22, -.02 - i * .13, dz); fg.userData.cb = 1; rb.add(fg);
      const cap = cyl(.026, .026, .06, glow(0x7fd8a0, 1.8), 12, fg); cap.rotation.z = Math.PI / 2; cap.position.x = .03; cap.userData.cb = 1;
      const h = box(.1, .1, .14, HM.off, .04, 0, 0, fg); h.userData.pick = 'fuse:' + k + ':' + i;
      return { g: fg, cap, ok: true, out: 0, t: 1 };
    });
    return { lever, on: true, k: 1, fuses };
  });
  // a spares shelf under the box: three fuses in a tray and a spare module crate on the floor
  slab(-3.88, -3.4, 1.27, 1.6, 10.62, 11.6, M.dark, g);
  { const sp = new T.Group(); sp.position.set(-3.5, 1.62, 11.1); g.add(sp); for (let i = 0; i < 5; i++) { const f = cyl(.022, .022, .07, glow(0x7fd8a0, .6), 10, sp); f.rotation.x = Math.PI / 2; f.position.set(0, .02, -.2 + i * .1); } }
})();
function modToggle(e) { e.want = e.want ? 0 : 1; e.t = 0; play(e.want ? 'locker' : 'lock', e.g.getWorldPosition(V()));
  say(e.want ? 'Модуль ' + e.id + ' расфиксирован и выдвинут. Замена из запаса — в следующей волне' : 'Модуль на месте, защёлки закрыты'); }
function fuseBlow(k, why) { const r = ENG.relay && ENG.relay[k]; if (!r) return false; const f = r.fuses.find(q => q.ok); if (!f) return false;
  f.ok = false; f.t = 0; play('thud', SHIP.localToWorld(engP(V(-3.4, 2.1, 11.1)))); shipFx(engP(V(-3.35, 2.1, 11.1 + (k ? .24 : -.24))), V(1, .3, 0).normalize());   // ship space, like the scar pool
  if (why) say('Сгорел предохранитель в реле ' + (k ? 'Б (жилой)' : 'А (трюм)') + ': ' + why); return true; }
function fuseFix(k, i) { const f = ENG.relay[k].fuses[i]; if (f.ok) { play('click'); return say('Предохранитель исправен'); }
  f.ok = true; f.t = 0; play('clamp', SHIP.localToWorld(engP(V(-3.4, 2.1, 11.1)))); say('Предохранитель заменён из запаса'); }
function relayFlip(k) { const r = ENG.relay[k]; r.on = !r.on; play('switch', SHIP.localToWorld(engP(V(-3.4, 2.3, 11.1)))); say('Реле ' + (k ? 'Б' : 'А') + (r.on ? ': включено' : ': отключено, ' + (k ? 'жилой отсек' : 'трюм') + ' без света')); }
function engTick(dt) {
  for (const e of ENG.mods) {
    e.t = Math.min(1, e.t + dt / .55);
    const tgt = e.want, x = e.t >= 1 ? tgt : (() => { const u = e.t, back = 1.70158, ob = 1 + (back + 1) * Math.pow(u - 1, 3) + back * Math.pow(u - 1, 2); return tgt ? ob : 1 - ob; })();   // ease-out with a small overshoot
    e.g.position.x = e.x0 - e.s * .3 * x;
    const md = typeof MODS !== 'undefined' && MODS[e.id], h = md ? md.h : 1;
    if (Math.abs(h - e.lastH) > .004) { e.lastH = h; e.scr.userData.tex.redraw(); }
    e.led.material.color.set(h > .6 ? 0x7fd8a0 : h > .3 ? 0xf0b22e : 0xe2574c).multiplyScalar(h > .3 || (now * 3) % 1 < .5 ? 2.2 : .3);
    if (h < .3 && Math.random() < dt * .6) shipFx(engP(V(e.x0 - e.s * .3, 2.1, e.g.position.z)), V(-e.s, .4, 0).normalize());
  }
  for (const r of ENG.relay || []) {
    r.k += ((r.on ? 1 : 0) - r.k) * Math.min(1, dt * 18); r.lever.rotation.z = lerp(-.7, .7, r.k);
    for (const f of r.fuses) { f.t = Math.min(1, f.t + dt * 3); f.g.position.x = .22 + (f.ok ? (1 - f.t) * .06 : f.t * .05); f.cap.material.color.set(f.ok ? 0x7fd8a0 : 0x3a1410).multiplyScalar(f.ok ? 1.8 : 1); }
  }
  // a hit on life support or the engine (06j's WEAR log) blows a fuse: Б for life support, А for the engine
  if (typeof WEAR !== 'undefined' && WEAR.length !== ENG.wearSeen) {
    if (WEAR.length < ENG.wearSeen) ENG.wearSeen = 0;
    for (let i = ENG.wearSeen; i < WEAR.length; i++) { const w = WEAR[i]; if (w && (w.mod === 'life' || w.mod === 'engine') && (w.dmg || 0) > .04) fuseBlow(w.mod === 'life' ? 1 : 0, 'удар по ' + (w.mod === 'life' ? 'жизнеобеспечению' : 'двигателю')); }
    ENG.wearSeen = WEAR.length;
  }
}

// ---------- a working hold (Т20, Т2): wall racks with strapped crates and a net, D-rings, a hoist over the walkway ----------
const HOIST = { z: 1.2, want: 1.2, sw: 0, swV: 0, btnK: 0 };
// the hoist in HOISTROOT: on the K-12 v2 it runs under the hold's roof over the walkway between the pallet rows (06o)
const HOIST_OFF = V2ON ? V(0, 1.35, 13) : V(0, 0, 0);
const HOISTROOT = new T.Group(); HOISTROOT.position.copy(HOIST_OFF); HOISTROOT.userData.v2keep = 1; SHIP.add(HOISTROOT);
(() => {
  const g = SHIP, r = rng(41);
  const crates = [], straps = [], steel = [];
  const crateM = std({ color: 0x55697a, roughness: .7, metalness: .2 }), crateO = std({ color: 0xb8762e, roughness: .7 }), strapM = std({ color: 0xd7a11e, roughness: .8 });
  for (const s of [-1, 1]) {
    const [z0, z1] = s < 0 ? [.15, 7.7] : [.0, 7.7];
    for (const y of [1.3, 2.18, 2.92]) steel.push([SXU, sxM(s * 3.64, y, (z0 + z1) / 2, .5, .05, z1 - z0)]);
    for (let z = z0; z <= z1 + .01; z += (z1 - z0) / 4) steel.push([SXU, sxM(s * 3.42, 2.1, z, .05, 1.65, .05)], [SXU, sxM(s * 3.86, 2.1, z, .05, 1.65, .05)]);
    for (const y of [1.33, 2.21]) for (let z = z0 + .25; z < z1 - .3;) {
      const w = .45 + r() * .4, h = .38 + r() * .4, d = .38 + r() * .08;
      if (z + w > z1 - .1) break;
      crates.push([SXU, sxM(s * (3.86 - d / 2), y + h / 2, z + w / 2, d, h, w), r() < .3 ? 1 : 0]);
      straps.push([SXU, sxM(s * (3.86 - d / 2), y + h / 2, z + w / 2, d + .012, h + .012, .04)]);
      z += w + .08 + r() * .15;
    }
    SOL.push({ x0: s < 0 ? -3.95 : 3.35, x1: s < 0 ? -3.35 : 3.95, y0: 1.24, y1: 3.0, z0: z0 - .05, z1: z1 + .05 });
  }
  sxMerge(crates.filter(c => !c[2]).map(c => [c[0], c[1]]), crateM, g); sxMerge(crates.filter(c => c[2]).map(c => [c[0], c[1]]), crateO, g);
  sxMerge(straps, strapM, g, false); sxMerge(steel, M.steel, g);
  // a cargo net over the starboard upper shelf: one transparent mesh with a woven texture
  const net = new T.Mesh(new T.PlaneGeometry(3.6, .72), new T.MeshStandardMaterial({ map: canvasTex(256, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(40,44,40,.95)'; c.lineWidth = 3;
    for (let x = -h; x < w + h; x += 14) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h, h); c.stroke(); c.beginPath(); c.moveTo(x + h, 0); c.lineTo(x, h); c.stroke(); } c.fillStyle = 'rgba(215,161,30,.95)'; c.fillRect(0, 0, w, 5); c.fillRect(0, h - 5, w, 5); }), transparent: true, alphaTest: .3, side: T.DoubleSide, roughness: .9 }));
  net.position.set(3.405, 2.58, 4.4); net.rotation.y = -Math.PI / 2; g.add(net);
  // D-ring tie-downs along both edges of the walkway: low, rounded, read at the feet
  // merged in four chunks along the hold, so each mesh stays local (cheap to cull and to ray-test)
  const ringG = new T.TorusGeometry(.05, .012, 4, 10);
  for (let k = 0; k < 4; k++) { const rs = []; for (const x of [-2.95, -.55, .55, 2.95]) for (let z = -1.2; z <= 11; z += 1.6) if (Math.min(3, Math.floor((z + 1.2) / 3.2)) === k) rs.push([ringG, sxM(x, 1.275, z, 1, 1, 1, Math.PI / 2)]); sxMerge(rs, HM.chrome, g, false); }
  // the hoist: a yellow I-beam along the hold's centre line under the roof seam, a trolley, a chain and a hook block
  sxMerge([[SXU, sxM(0, 6.25, 5, .16, .03, 13.6)], [SXU, sxM(0, 6.12, 5, .03, .26, 13.6)], [SXU, sxM(0, 5.99, 5, .16, .03, 13.6)],
    [SXU, sxM(0, 6.35, -1.75, .3, .25, .3)], [SXU, sxM(0, 6.35, 11.75, .3, .25, .3)]], M.yellow, HOISTROOT);
  const tr = HOIST.g = new T.Group(); tr.position.set(0, 5.9, HOIST.z); tr.userData.cb = 1; HOISTROOT.add(tr);
  box(.34, .14, .42, M.dark, 0, 0, 0, tr);
  for (const dz of [-.14, .14]) { const w = cyl(.05, .05, .2, M.steel, 10, tr); w.rotation.z = Math.PI / 2; w.position.set(0, .1, dz); }
  const sw = HOIST.swing = new T.Group(); sw.position.y = -.07; tr.add(sw);
  const ch = cyl(.012, .012, 1.05, M.steel, 5, sw); ch.position.y = -.53;
  const blk = box(.16, .22, .1, M.yellow, 0, -1.15, 0, sw);
  const hk = new T.Mesh(new T.TorusGeometry(.06, .016, 6, 12, Math.PI * 1.4), M.steel); hk.position.y = -1.33; hk.rotation.z = Math.PI * .8; sw.add(hk);
  { const h = box(.3, .4, .3, HM.off, 0, -1.2, 0, sw); h.userData.pick = 'hoist'; }
  screen(HOISTROOT, .9, .16, 256, 46, (c, w, h) => label(c, w, h, 'ТАЛЬ 0,5 т · РАБОТАТЬ ТОЛЬКО С ПУЛЬТА', { size: 20, bg: '#e3b021', fg: '#15181c', font: FT }), V(0, 5.82, -1.93), 0);
})();
function hoistTick(dt) {
  const H = HOIST; if (!H.g) return;
  const z0 = H.z, d = H.want - H.z; H.z += Math.sign(d) * Math.min(Math.abs(d), dt * 1.4); H.g.position.z = H.z;
  const acc = (H.z - z0) / Math.max(dt, 1e-3) - (H.v || 0); H.v = (H.z - z0) / Math.max(dt, 1e-3);
  H.swV += (-H.sw * 9 - acc * .9 - H.swV * .9) * dt; H.sw += H.swV * dt; H.swing.rotation.x = H.sw;   // the hook swings as it starts and stops
}
function hoistGo() { const H = HOIST; H.want = H.want < 6 ? 10.4 : 1.2; play('mag', HOISTROOT.localToWorld(V(0, 5.9, H.z))); say(H.want > 6 ? 'Таль: к корме' : 'Таль: к носу трюма'); }

// ---------- home details (Т21, Т22): the cabin and the galley ----------
(() => {
  const g = SHIP;
  // over the bunk: photos and a child's drawing, flat on the wall above the pillow
  const photo = (z, y, w, h, draw) => screen(g, w, h, 128, Math.round(128 * h / w), draw, V(-3.29, y, z), Math.PI / 2);
  photo(-4.45, 2.4, .2, .26, (c, w, h) => { c.fillStyle = '#efe8d8'; c.fillRect(0, 0, w, h); const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6d8fa8'); gr.addColorStop(1, '#c9a46a'); c.fillStyle = gr; c.fillRect(10, 10, w - 20, h - 40);
    c.fillStyle = '#3b2a22'; for (const [x, s] of [[40, 22], [70, 26], [96, 18]]) { c.beginPath(); c.arc(x, h - 70, s * .4, 0, 7); c.fill(); c.fillRect(x - s * .35, h - 62, s * .7, 34); } });
  photo(-4.12, 2.55, .16, .12, (c, w, h) => { c.fillStyle = '#efe8d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b5d78'; c.fillRect(8, 8, w - 16, h - 16); c.fillStyle = '#f4d29a'; c.beginPath(); c.arc(w * .7, h * .4, 12, 0, 7); c.fill(); });
  photo(-3.6, 2.42, .3, .22, (c, w, h) => { c.fillStyle = '#f7f3ea'; c.fillRect(0, 0, w, h); c.lineWidth = 5; c.strokeStyle = '#d8532f'; c.beginPath(); c.moveTo(20, h - 20); c.lineTo(60, 25); c.lineTo(100, h - 20); c.stroke();
    c.strokeStyle = '#2f7f86'; c.beginPath(); c.arc(95, 30, 14, 0, 7); c.stroke(); c.fillStyle = '#3f7a45'; c.fillRect(0, h - 14, w, 14); });
  // a jacket on a hook by the bunk's head, boots under it, books and a mug on the shelf
  const jk = std({ color: 0x48523a, roughness: .9 });
  { const j = new T.Mesh(new T.CapsuleGeometry(.17, .42, 4, 10), jk); j.scale.set(1, 1, .45); j.position.set(-2.78, 2.42, -4.92); g.add(j);
    const sl = new T.Mesh(new T.CapsuleGeometry(.05, .38, 3, 8), jk); sl.position.set(-2.6, 2.33, -4.9); sl.rotation.z = .18; g.add(sl);
    const hook = cyl(.012, .012, .06, HM.chrome, 6, g); hook.rotation.x = Math.PI / 2; hook.position.set(-2.78, 2.74, -4.97); }
  const boot = std({ color: 0x2a221c, roughness: .8 });
  for (const dx of [0, .14]) { const b = new T.Mesh(new T.CapsuleGeometry(.055, .2, 3, 8), boot); b.rotation.x = Math.PI / 2; b.position.set(-2.05 + dx, 1.3, -2.75); g.add(b);
    const sh = cyl(.055, .06, .22, boot, 8, g); sh.position.set(-2.05 + dx, 1.41, -2.85); }
  { const bk = []; const r = rng(5); let z = -4.8; while (z < -3.2) { const w = .03 + r() * .03, h = .16 + r() * .08; bk.push([SXU, sxM(-3.15, 3.05 + h / 2, z + w / 2, .15, h, w, 0, 0, r() < .15 ? .25 : 0), r()]); z += w + .006; }
    sxMerge(bk.filter(b => b[2] < .5).map(b => [b[0], b[1]]), std({ color: 0x7a3b2a, roughness: .8 }), g, false); sxMerge(bk.filter(b => b[2] >= .5).map(b => [b[0], b[1]]), std({ color: 0x2c4a55, roughness: .8 }), g, false); }
  { const mug = cyl(.04, .036, .09, std({ color: 0xd8532f, roughness: .5 }), 12, g); mug.position.set(-2.9, 3.1, -3.0); }
  // the crew board in the galley: notes, a duty roster, a postcard, a lunch list
  screen(g, .7, .5, 280, 200, (c, w, h) => { c.fillStyle = '#b48a5a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3a2a1c'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8);
    const note = (x, y, ww, hh, bg, lines, rot) => { c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = bg; c.fillRect(0, 0, ww, hh); c.fillStyle = '#26221c'; c.font = '500 18px ' + FT; lines.forEach((l, i) => c.fillText(l, 8, 24 + i * 22)); c.fillStyle = '#c8322b'; c.beginPath(); c.arc(ww / 2, 6, 5, 0, 7); c.fill(); c.restore(); };
    note(18, 20, 120, 96, '#f4efe4', ['ДЕЖУРСТВА', 'пн — М.', 'вт — я', 'ср — М.'], -.05);
    note(150, 18, 110, 72, '#f0d36a', ['фильтры', 'в Ковше!!'], .06);
    note(146, 104, 118, 80, '#9fd0d8', ['кофе', 'кончается'], -.03);
    note(22, 124, 112, 62, '#e9b464', ['КОВШ ждёт', 'открытка'], .04); }, V(-2.3, 2.62, -7.375), Math.PI);
})();

// ---------- tactile picks: what the click does, and what it is called ----------
Object.assign(LIFE, {
  alCycle() { const i = (() => { const lp = SHIP.worldToLocal(V().copy(P.pos)); return lp.x < -.8 ? 0 : 1; })(); AL.btnK[i] = 1; alCycle(); },
  hgLift() { HGL.btnK = 1; hgLiftCall(false); },
  hoist() { HOIST.btnK = 1; hoistGo(); },
});
for (const e of ENG.mods) LIFE['mod:' + e.id] = () => modToggle(e);
ENG.relay.forEach((r, k) => { LIFE['relay:' + k] = () => relayFlip(k); r.fuses.forEach((f, i) => LIFE['fuse:' + k + ':' + i] = () => fuseFix(k, i)); });
Object.assign(LIFE_NAME, {
  alCycle: () => AL.st === 'in' ? 'Шлюз: сбросить давление и открыть люк' : AL.st === 'out' ? 'Шлюз: закрыть люк и наддуть' : 'Шлюз в цикле',
  hgLift: () => HGL.ph === 'bottom' ? 'Лифт Л-2: отправить груз на склад' : 'Лифт Л-2 в работе',
  hoist: () => HOIST.want < 6 ? 'Таль: отогнать к корме' : 'Таль: подогнать к носу',
});
const MOD_NAMES = { engine: 'двигатель МД-40', shield: 'щит ГЩ-2', life: 'жизнеобеспечение ЖО-3', gunL: 'питание левого орудия', gunR: 'питание правого орудия' };
for (const e of ENG.mods) LIFE_NAME['mod:' + e.id] = () => (e.want ? 'Задвинуть и зафиксировать: ' : 'Расфиксировать и выдвинуть: ') + MOD_NAMES[e.id];
ENG.relay.forEach((r, k) => { LIFE_NAME['relay:' + k] = () => 'Реле ' + (k ? 'Б · жилой' : 'А · трюм') + (r.on ? ': отключить' : ': включить');
  r.fuses.forEach((f, i) => LIFE_NAME['fuse:' + k + ':' + i] = () => f.ok ? 'Предохранитель исправен' : 'Заменить предохранитель'); });

function shipIntTick(dt) { lgTick(dt); alTick(dt); engTick(dt); hoistTick(dt); }
// for tests (TEST mode: window is the vm context)
if (typeof window !== 'undefined') window.__shipvis = { LG, lgWant, lgTick, AL, alCycle, alTick, ENG, fuseBlow, fuseFix, relayFlip, modToggle, HOIST, hoistGo, HGL, hgLiftCall, hgLiftTick, SHIPVIS, SHIPANCHOR, shipScar, HG_SOLID, shipIntTick, SH, HUB, get MODS() { return typeof MODS !== 'undefined' ? MODS : null; }, get WEAR() { return typeof WEAR !== 'undefined' ? WEAR : null; } };
