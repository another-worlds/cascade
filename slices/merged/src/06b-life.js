// ================= life on board: doors, power, the galley, the shower, the locker, screens =================
// Everything here is touched by hand: a click on the thing itself, no menus.
const SEATMOVE = { t: 1, from: V(), q: new T.Quaternion() };
const POWER = { guard: 0, guardT: 0, sw: 0, swT: 0, boot: -1, k: 0 };
const COFFEE = { st: 0, t: 0, sips: 0, held: false, sip: 0 };
const SHOWER = { on: false, k: 0 };
const LOCK = { open: false, k: 0 };
const STATUS = { page: 0, t: 0 };
const LAMP = { on: false };
let COMM_T = 0;
// the cup in the hand: a child of the camera, left of the paper
const CUPH = new T.Group(); CUPH.position.set(-.27, -.25, -.5); CUPH.visible = false; camera.add(CUPH);
{
  const b = cyl(.04, .035, .09, HM.sheet, 14, CUPH); b.castShadow = false;
  const c = new T.Mesh(new T.CircleGeometry(.036, 14), std({ color: 0x3a2214, roughness: .3 })); c.rotation.x = -Math.PI / 2; c.position.y = .045; CUPH.add(c); CUPH.userData.coffee = c;
  const h = new T.Mesh(new T.TorusGeometry(.025, .007, 6, 12, Math.PI), HM.sheet); h.position.set(.045, 0, 0); h.rotation.z = -Math.PI / 2; CUPH.add(h);
}
// steam over a fresh cup
const STEAM = (() => {
  const n = 14, g = new T.BufferGeometry(), pos = new Float32Array(n * 3); g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = new T.Points(g, new T.PointsMaterial({ map: sprite, size: .05, color: 0xdfe6ea, transparent: true, opacity: .35, depthWrite: false }));
  m.visible = false; m.frustumCulled = false; SH.props.coffee.add(m); return { m, pos, n };
})();

const LIFE = {
  power() {
    if (S.power) { play('click'); return say('Питание включено. В рейсе его не трогают'); }
    if (POWER.guard < .5) { POWER.guard = 1; play('guard'); return say('Колпачок поднят. Ещё клик: тумблер «Питание»'); }
    POWER.sw = 1; S.power = true; POWER.boot = 0; play('switch'); play('boot');
    LATER.push({ at: now + 3.2, f: () => { radio('self', 'Основная шина под нагрузкой. Реактор, жизнеобеспечение, связь, камеры в работе.'); say(S.clamped ? 'R или жёлтая кнопка «Диспетчер» слева на доске: запрос на выход' : ''); } });
  },
  comm() { COMM_T = .25; play('click'); radioCall(); },
  coffee() {
    if (COFFEE.st === 1) return say('Кофемашина ещё варит');
    if (COFFEE.st === 2) return LIFE.cup();
    if (COFFEE.held) return LIFE.sip() || undefined;
    COFFEE.st = 1; COFFEE.t = 0; play('brew'); say('Кофемашина загудела');
  },
  cup() {
    if (COFFEE.st !== 2) return;
    COFFEE.st = 0; COFFEE.held = true; COFFEE.sips = 0; SH.props.cup.visible = false; CUPH.visible = true; CUPH.userData.coffee.visible = true;
    play('paper'); say('Кружка в руке. Клик в пустоту: глоток');
  },
  sip() {
    if (!COFFEE.held || COFFEE.sip > 0) return false;
    COFFEE.sip = 1; play('sip'); COFFEE.sips++;
    if (COFFEE.sips >= 3) LATER.push({ at: now + 1, f: () => { CUPH.visible = false; COFFEE.held = false; say('Кофе допит, кружка в мойке'); } });
    return true;
  },
  shower() { SHOWER.on = !SHOWER.on; play('click'); say(SHOWER.on ? 'Душ течёт. Ещё клик: выключить' : 'Душ выключен'); },
  locker() { LOCK.open = !LOCK.open; play('locker'); if (LOCK.open) say('Скафандр на месте, баллоны полные'); },
  lamp() { LAMP.on = !LAMP.on; play('click'); },
  status() { STATUS.page = (STATUS.page + 1) % 3; play('click'); SH.statusMesh.userData.tex.redraw(); },
};
const LIFE_NAME = {
  power: () => S.power ? 'Питание включено' : POWER.guard < .5 ? 'Поднять колпачок «Питание»' : 'Тумблер «Питание»',
  comm: () => 'Кнопка «Диспетчер»', coffee: () => COFFEE.st === 1 ? 'Кофемашина варит' : 'Кофемашина', cup: () => 'Взять кружку',
  shower: () => SHOWER.on ? 'Выключить душ' : 'Включить душ', locker: () => LOCK.open ? 'Закрыть шкафчик' : 'Открыть шкафчик',
  lamp: () => LAMP.on ? 'Погасить лампу' : 'Лампа над столом', status: () => 'Экран борта: листать',
};

// ---------- the ship's own screens ----------
function dashDraw(c, w, h) {
  if (!S.power) {
    c.fillStyle = '#030405'; c.fillRect(0, 0, w, h);
    if ((now % 1.6) < .8) { c.fillStyle = '#5a1712'; c.fillRect(w / 2 - 6, h / 2 - 6, 12, 12); }
    txt(c, 'ОСНОВНАЯ ШИНА ОТКЛЮЧЕНА', w / 2 + 20, h / 2 - 10, 18, '#6a2a22', 600, FM);
    return;
  }
  if (POWER.boot >= 0 && POWER.boot < 3) {
    c.fillStyle = '#05080c'; c.fillRect(0, 0, w, h);
    const L = ['К-12 · БОРТОВОЙ КОМПЬЮТЕР', 'реактор ............ 100 %', 'шина А, шина Б ..... норма', 'жизнеобеспечение ... норма', 'связь, транспондер . норма', 'камеры трюма, днища  норма', 'двигатели ......... прогрев'];
    const n = Math.floor(POWER.boot / 3 * (L.length + 1));
    for (let i = 0; i < Math.min(n, L.length); i++) txt(c, L[i], 30, 14 + i * 26, 20, i === 0 ? '#6DB3C0' : '#B7C2CA', 500, FM);
    c.fillStyle = '#6DB3C0'; c.fillRect(30, h - 16, (w - 60) * clamp(POWER.boot / 3, 0, 1), 4);
    return;
  }
  drawDash(c, w, h);
}
function statusDraw(c, w, h) {
  c.fillStyle = '#071015'; c.fillRect(0, 0, w, h); c.fillStyle = '#63d3d8'; c.fillRect(0, 0, w, 4);
  const pg = ['БОРТ', 'ГРУЗ', 'РЕЙС'][STATUS.page];
  txt(c, 'К-12 · ' + pg, 18, 14, 24, '#63d3d8', 600);
  txt(c, (STATUS.page + 1) + '/3 · клик', w - 110, 18, 16, '#4b7c80', 500, FM);
  const row = (i, a, b, col = '#F3F1EC') => { txt(c, a, 18, 60 + i * 36, 20, '#7d8a96'); txt(c, b, 270, 60 + i * 36, 22, col, 600, FM); };
  if (STATUS.page === 0) {
    row(0, 'питание', S.power ? 'основная шина' : 'береговое', S.power ? '#7fd8a0' : '#f0b22e');
    row(1, 'воздух', '101 кПа · 21 °C'); row(2, 'вода', SHOWER.on ? '412 л ↓' : '412 л');
    row(3, 'реактор', S.power ? '100 %' : 'холостой', S.power ? '#F3F1EC' : '#7d8a96');
    row(4, 'двери', SH.doors.map(d => d.open > .5 ? 'откр' : 'закр').join(' · '));
  } else if (STATUS.page === 1) {
    const cargo = PAL.filter(p => p.where === 'hold'), back = BACK.filter(b => b.where === 'hold');
    row(0, 'в трюме', cargo.length ? cargo.length + ' платформы · фильтры' : back.length ? back.length + ' платформы · картриджи' : 'пусто');
    row(1, 'масса', shipMass().toFixed(1) + ' т', shipMass() > 50 ? '#f0b22e' : '#F3F1EC');
    const bad = cargo.reduce((n, p) => n + p.cs.filter(x => x.cond < .95).length, 0);
    row(2, 'контейнеры', bad ? bad + ' с повреждением' : 'целы', bad ? '#e2574c' : '#7fd8a0');
    row(3, 'накладная', S.manifest === 2 ? '4471 · Ковш' : '—'); row(4, 'приёмка', S.accept === 'clause' ? 'с оговоркой' : S.accept ? 'без замечаний' : '—');
  } else {
    row(0, 'откуда', 'Кольцо СТ-400 · док 2'); row(1, 'куда', 'Порт «Ковш» · площадка 3'); row(2, 'коридор', '14 км · маяк 700 м');
    row(3, 'кошелёк', fmt(S.wallet) + ' кр'); row(4, 'норма рейса', '15:00');
  }
}
SH.statusMesh.userData.tex.userData.draw = statusDraw;

// ---------- the tick: doors, animations, lights ----------
const _lp = V();
function lifeTick(dt) {
  const t = now;
  // doors open by themselves for a walking person close to them, with a hiss
  SHIP.updateMatrixWorld();
  const lp = P.mode === 'walk' ? SHIP.worldToLocal(_lp.copy(P.pos)) : null;
  SH.doors.forEach((d, i) => {
    const want = lp && Math.abs(lp.x) < 1.7 && Math.abs(lp.z - d.z) < 2.3 && lp.y > .6 && lp.y < 2.6 ? 1 : 0;
    if (want !== d.want) { d.want = want; if (d.open > .02 || want) play('door', SHIP.localToWorld(V(0, 1.6, d.z))); }
    d.open = clamp(d.open + (want ? 1 : -1) * dt * 2.6, 0, 1);
    const k = smooth(d.open);
    for (const l of d.leaves) l.position.x = l.userData.s * .74 * k;
    for (const l of SH.doorLights.slice(i * 2, i * 2 + 2)) l.material.color.set(k > .1 ? 0x7fd8a0 : 0x63d3d8).multiplyScalar(2);
  });
  // the paper slides up into the hand and down into the pocket
  if (PAPER.stowed) {
    if (PAPER.anim === -1) PAPER.anim = 1;
    PAPER.anim = Math.max(0, (PAPER.anim || 0) - dt * 4); PAPER.hand.visible = PAPER.anim > .02;
  } else if (PAPER.hand.visible) PAPER.anim = Math.min(1, (PAPER.anim === undefined ? 1 : PAPER.anim) + dt * 4);
  { const k = smooth(clamp(PAPER.anim === undefined ? 1 : PAPER.anim, 0, 1)); PAPER.hand.position.set(.27 + (1 - k) * .08, -.26 - (1 - k) * .34, -.5); }
  { const r = P.mode === 'cart' ? 1e-4 : 1; PAPER.hand.scale.setScalar(P.mode === 'seat' ? 1e-4 : r); CUPH.scale.setScalar(r); }   // the mast camera sees no hands; in the seat they hold the stick
  // the guard, the switch, the comm button
  POWER.guardT = lerp(POWER.guardT, POWER.guard, 1 - Math.exp(-dt * 14)); SH.props.guard.rotation.x = -POWER.guardT * 1.9;
  POWER.swT = lerp(POWER.swT, POWER.sw, 1 - Math.exp(-dt * 22)); SH.props.sw.rotation.x = lerp(.5, -.5, POWER.swT);
  SH.props.pwLamp.material.color.set(S.power ? 0x7fd8a0 : 0xe2574c).multiplyScalar(S.power ? 2.4 : (t % 1.2 < .6 ? 2.4 : .4));
  COMM_T = Math.max(0, COMM_T - dt); SH.props.commCap.position.y = COMM_T > 0 ? .012 : .03;
  SH.props.commCap.material.color.set(0xf0b22e).multiplyScalar(S.power ? .55 + 1.2 * Math.max(0, Math.sin(t * 3)) * (S.clamped && !S.clear ? 1 : 0) : .12);   // dim unless the dispatcher waits
  // the boot: lights come up one after another
  if (POWER.boot >= 0 && POWER.boot < 3) POWER.boot += dt;
  POWER.k = S.power ? (POWER.boot < 0 || POWER.boot >= 3 ? 1 : clamp(POWER.boot / 2.2, 0, 1)) : 0;
  SH.cockLight.intensity = lerp(.18, .4, POWER.k) * (CK.light ? 1 : .12); SH.cockLight.color.set(POWER.k > .3 ? 0x9fd6ff : 0xff5a3c);
  for (const [i, m] of SH.mfd.entries()) { const on = POWER.k > .5 && PIP.rts.length; m.material.color.set(on ? 0xd8eef2 : 0x050708); if (on) m.material.color.multiplyScalar(2.2); m.material.map = on ? PIP.rts[PIP.front || 0].texture : null; m.material.needsUpdate = m.userData.on !== !!on; m.userData.on = !!on; }
  // landing lights when flying near either station
  const near = !S.clamped && S.where !== 'space' && S.power && CK.land;
  for (const l of SH.landing) l.material.color.set(0xfff3dc).multiplyScalar(near ? 3 : 0);
  // the galley
  if (COFFEE.st === 1) { COFFEE.t += dt; SH.props.coffeeBtn.material.color.set(0x63d3d8).multiplyScalar(1 + 2 * (t * 4 % 1 < .5)); if (COFFEE.t > 3.2) { COFFEE.st = 2; SH.props.cup.visible = true; play('chime'); say('Кофе готов'); } }
  else SH.props.coffeeBtn.material.color.set(0x63d3d8).multiplyScalar(2);
  STEAM.m.visible = COFFEE.st >= 1;
  if (STEAM.m.visible) { for (let i = 0; i < STEAM.n; i++) { const ph = (t * .5 + i / STEAM.n) % 1; STEAM.pos.set([.05 + Math.sin(i * 7 + t) * .02 * ph, .16 + ph * .35, Math.cos(i * 3 + t) * .02 * ph], i * 3); } STEAM.m.geometry.attributes.position.needsUpdate = true; }
  if (COFFEE.sip > 0) { COFFEE.sip = Math.max(0, COFFEE.sip - dt / .9); const k = Math.sin((1 - COFFEE.sip) * Math.PI); CUPH.position.set(-.27 + k * .2, -.25 + k * .15, -.5 + k * .2); CUPH.rotation.x = k * .9; }
  if (COFFEE.held) CUPH.userData.coffee.position.y = .045 - COFFEE.sips * .012;
  // the shower: falling streaks and a hiss
  SHOWER.k = lerp(SHOWER.k, SHOWER.on ? 1 : 0, 1 - Math.exp(-dt * 6));
  const W = SH.props.water; W.m.visible = SHOWER.k > .02;
  if (W.m.visible) { W.base.forEach((b, i) => { const y = 3.4 - ((b[2] + t * 2.2) % 1) * 2.1; W.pos.set([b[0], y, b[1], b[0], y - .14, b[1]], i * 6); }); W.m.geometry.attributes.position.needsUpdate = true; W.m.material.opacity = .45 * SHOWER.k; }
  // the locker swings
  LOCK.k = lerp(LOCK.k, LOCK.open ? 1 : 0, 1 - Math.exp(-dt * 7)); SH.props.locker.rotation.y = LOCK.k * 1.65; SH.props.suit.visible = LOCK.k > .05;
  // the reading lamp
  SH.props.lamp.intensity = LAMP.on ? 1.3 : 0; SH.props.lampMesh.material.color.set(0xffe0b0).multiplyScalar(LAMP.on ? 2.2 : .3);
  if ((STATUS.t -= dt) <= 0) { STATUS.t = 1; if (camera.position.distanceTo(SHIP.localToWorld(V(2, 2.6, -11))) < 9) SH.statusMesh.userData.tex.redraw(); }
  // sound loops tied to the hab
  if (A.ctx && A.loops.shower) {
    const sp = SHIP.localToWorld(V(2.7, 2.3, -2.95)), ds = camera.position.distanceTo(sp);
    if (A.showerPan && A.showerPan.positionX) { A.showerPan.positionX.value = sp.x; A.showerPan.positionY.value = sp.y; A.showerPan.positionZ.value = sp.z; }
    setLoop('shower', SHOWER.k * .09 * clamp(1 - ds / 9, 0, 1), 2600);
  }
}

// ---------- picture in picture: two cockpit screens with live cameras, one corner feed on the HUD ----------
const PIP = { rts: [], cams: [], hud: new T.PerspectiveCamera(55, 1.6, .1, 30000), kind: null, n: 0 };
if (!TEST) {
  // one render target for the one camera screen: small and refreshed every fourth frame, which is plenty for a monitor
  // two targets: the screen shows the front one while the back one is drawn a quarter of the scene per frame (no frame pays for a whole second view)
  for (let i = 0; i < 2; i++) PIP.rts.push(new T.WebGLRenderTarget(320, 202, { encoding: T.sRGBEncoding })); PIP.front = 0; PIP.ph = 4; PIP.cams.push(new T.PerspectiveCamera(66, 320 / 202, .05, 8000));
}
// the corner feed only shows what the player can't see and needs right now: the crane over the hold while it loads,
// the pirate behind during an interdiction. Everything else lives on the cockpit's camera screens. V hides it.
function pipKind() {
  if (PIP.off) return null;
  if (ARM.busy && S.loading === 1 && S.where === 'hub' && P.mode === 'walk') return { k: 'crane', n: 'МАНИПУЛЯТОР ДОКА 2 · СВЕРХУ' };
  if (S.interdict) return { k: 'rear', n: 'КОРМА · ' + Math.round(PIRATE.position.distanceTo(SHIP.position)) + ' м' };
  return null;
}
function placePip(cam, kind) {
  const L = (x, y, z) => SHIP.localToWorld(V(x, y, z));
  if (kind === 'crane') { cam.position.copy(L(-6, 17, 16)); cam.up.set(0, 1, 0); cam.lookAt(L(0, 2, 4)); }
  else if (kind === 'rear') { cam.position.copy(L(0, 6.4, 7.5)); cam.up.copy(V(0, 1, 0).applyQuaternion(SHIP.quaternion)); cam.lookAt(S.interdict ? PIRATE.position : L(0, 2.4, 34)); }   // the tail and both engines in frame
  else if (kind === 'belly') { cam.position.copy(L(0, .3, -6)); cam.up.copy(V(0, 0, -1).applyQuaternion(SHIP.quaternion)); cam.lookAt(L(0, -20, -9)); }
  else if (kind === 'lift') { cam.position.copy(port(21, 6, 24)); cam.up.set(0, 1, 0); cam.lookAt(port(15, 0, 21)); }
  else if (kind === 'escort') { const e = ESCORT.list.find(x => x.st !== 'off'); cam.position.copy(L(0, 3.6, -18.5)); cam.up.copy(V(0, 1, 0).applyQuaternion(SHIP.quaternion)); cam.lookAt(e ? e.pos : L(0, 3, -200)); }
  else if (kind === 'hold') { cam.position.copy(L(0, 3.75, -1.7)); cam.up.copy(V(0, 1, 0).applyQuaternion(SHIP.quaternion)); cam.lookAt(L(0, 1.4, 8)); }
  cam.updateMatrixWorld();
}
const _pr = { x: 0, y: 0, w: 0, h: 0 }, _pf = new T.Frustum(), _pm = new T.Matrix4();
function pipRender() {
  if (TEST || !renderer) return;
  PIP.n++;
  const kind = started && !S.ended ? pipKind() : null, el = $('pip');
  // the camera screen is only fed when it is on, near, and actually in the frame; and at most every 66 ms (15 fps is plenty for a monitor)
  let mfdOn = S.power && POWER.k > .5 && camera.position.distanceTo(SHIP.localToWorld(V(0, 2.5, -14).add(CK_OFF))) < 10 && SH.mfd[0].visible;   // the bridge (CKROOT); only on the camera page
  // and not from behind the shut cockpit door: the screens are in the room past it
  if (mfdOn && SH.doors && SH.doors[1] && !(SH.doors[1].open > .02) && SHIP.worldToLocal(V().copy(camera.position)).z > SH.doors[1].z) mfdOn = false;
  if (mfdOn) { _pf.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); mfdOn = _pf.intersectsObject(SH.mfd[0]); }
  if (!kind && !mfdOn) { if (PIP.kind) { el.hidden = true; PIP.kind = null; } return; }
  const hide = [PAPER.hand, PAPER.big, CUPH, CK.holo, CK.beam, ...SH.mfd], vis = hide.map(o => o.visible);
  hide.forEach(o => { o.visible = false; });
  const sa = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  const sp = sky.position.clone();
  const tNow = performance.now();
  if (mfdOn && PIP.ph >= 4 && tNow - (PIP.last || 0) >= 66) { PIP.last = tNow; PIP.ph = 0; PIP.feed = camFeed(); placePip(PIP.cams[0], PIP.feed); }
  if (mfdOn && PIP.ph < 4) {
    // a quarter of the drawables per frame into the back target (the first quarter clears it, the sky only once); after four frames
    // the back target holds the whole view and becomes the one on the screen
    const cam = PIP.cams[0], ph = PIP.ph, hid = []; sky.position.copy(cam.position);
    portalHide(cam);
    scene.traverse(o => { if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine) || !o.visible) return; if (o === sky ? ph !== 0 : (o.id & 3) !== ph) { o.visible = false; hid.push(o); } });
    const ac = renderer.autoClear; renderer.autoClear = ph === 0;
    renderer.setRenderTarget(PIP.rts[1 - PIP.front]); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.autoClear = ac;
    for (const o of hid) o.visible = true; portalShow();
    if (++PIP.ph === 4) { PIP.front = 1 - PIP.front; for (const m of SH.mfd) if (m.userData.on) m.material.map = PIP.rts[PIP.front].texture; }
  }
  if (kind) {
    if (PIP.kind !== kind.k) { el.hidden = false; PIP.kind = kind.k; }
    $('pipL').textContent = kind.n;
    const r = el.getBoundingClientRect(), c = canvas.getBoundingClientRect();
    _pr.x = r.left - c.left; _pr.w = r.width; _pr.h = r.height; _pr.y = c.height - (r.top - c.top) - r.height;
    if (_pr.w > 10) {
      PIP.hud.aspect = _pr.w / _pr.h; PIP.hud.updateProjectionMatrix(); placePip(PIP.hud, kind.k); sky.position.copy(PIP.hud.position);
      renderer.setViewport(_pr.x, _pr.y, _pr.w, _pr.h); renderer.setScissor(_pr.x, _pr.y, _pr.w, _pr.h); renderer.setScissorTest(true);
      portalHide(PIP.hud); renderer.render(scene, PIP.hud); portalShow();
      renderer.setScissorTest(false); renderer.setViewport(0, 0, c.width, c.height);
    }
  } else if (PIP.kind) { el.hidden = true; PIP.kind = null; }
  sky.position.copy(sp);
  hide.forEach((o, i) => { o.visible = vis[i]; });
  renderer.shadowMap.autoUpdate = sa;
}

// ---------- the dispatcher's face: a small animated portrait in the radio panel ----------
const FACE = { c: null, x: null, who: null };
function faceTick() {
  if (TEST) return;
  if (!FACE.c) { FACE.c = $('commsC'); FACE.x = FACE.c.getContext ? FACE.c.getContext('2d') : null; }
  const x = FACE.x; if (!x || !COMMS.cur) return;
  const w = 88, h = 88, who = COMMS.cur.who, t = now;
  const col = { esc1: '#e8c56a', esc2: '#e8c56a', traf: '#9aa6ad', hub: '#6DB3C0', dock: '#6DB3C0', port: '#f0b22e', scan: '#f0b22e', plant: '#7fd8a0', pirate: '#e2574c', pirB: '#e2574c', pirS: '#e2574c', pirR: '#e2574c', self: '#B7C2CA' }[who] || '#6DB3C0';
  x.fillStyle = '#081016'; x.fillRect(0, 0, w, h);
  if (who === 'pirate' || who === 'pirB' || who === 'pirS' || who === 'pirR') {      // no face, only static
    for (let i = 0; i < 260; i++) { x.fillStyle = Math.random() < .5 ? '#2a0f0c' : '#5a1d17'; x.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
  } else if (who === 'self') {   // the ship's computer: a ring
    x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); x.arc(w / 2, h / 2 - 6, 18 + 3 * Math.sin(t * 6), 0, Math.PI * 2); x.stroke();
  } else {                       // a head and shoulders with a headset, lit by the console
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#12202a'); g.addColorStop(1, '#060a0e'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#1d2c36'; x.beginPath(); x.ellipse(w / 2, h + 6, 34, 26, 0, Math.PI, 0); x.fill();
    x.fillStyle = '#2b3c47'; x.beginPath(); x.ellipse(w / 2 + Math.sin(t * .7) * 1.5, 38, 15, 18, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = col; x.lineWidth = 2.5; x.beginPath(); x.arc(w / 2, 36, 18, Math.PI * 1.05, Math.PI * 1.95); x.stroke();
    x.beginPath(); x.moveTo(w / 2 - 17, 40); x.lineTo(w / 2 - 8, 52); x.stroke();
    if (Math.sin(t * 1.7) > .97) { x.fillStyle = '#2b3c47'; } else { x.fillStyle = '#c9d6dc'; x.fillRect(w / 2 - 7, 34, 3, 2); x.fillRect(w / 2 + 4, 34, 3, 2); }
  }
  // the voice: bars that move while the line is open
  x.fillStyle = col; for (let i = 0; i < 11; i++) { const a = (Math.sin(t * 17 + i * 1.3) * .5 + .5) * (Math.sin(t * 5.3 + i) * .4 + .6); x.fillRect(6 + i * 7, h - 8 - a * 14, 4, a * 14 + 2); }
  x.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < h; y += 3) x.fillRect(0, y, w, 1);
}
