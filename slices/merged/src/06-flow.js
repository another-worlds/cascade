
// ================= the haul: what each click and key does =================
const CART = S.cart;
const ROOF = { target: 0 };
const RAMP = { target: 1 };
const ARM = { q: [], step: null, done: 0, busy: false, after: null, carry: null };
const THRUST = 560;                  // kN; acceleration is thrust over mass, so the full hold is felt
const LATER = [];
const later = (d, f) => LATER.push({ at: now + d, f });
let SNAP = null, SHAKE = 0, FLASH = 0;
S.corDone = { out: false, back: false }; S.intDone = { out: false, back: false };
S.lastHard = -9; S.noClampUntil = 0; S.receiptTaken = false;
SH.roofA = 0; SH.ramp = 1;
for (const p of PAL) p.slot = -1;

// the outbound pallets that still have to reach the plant: a pallet dropped to pirates, or taken by them, no longer counts
function palNeed() { return PAL.filter(p => !['dropped', 'pirates', 'taken'].includes(p.where)).length; }
function shipMass() { let m = 38; for (const p of PAL) if (p.where === 'hold') m += p.cs.length * 6.1; for (const b of BACK) if (b.where === 'hold') m += 5; return m; }
function holdFree(i) { return !PAL.concat(BACK).some(p => (p.where === 'hold') && p.slot === i); }
function fwd() { return V(0, 0, -1).applyQuaternion(SHIP.quaternion); }

// ---------- the dock arm at the hub ----------
function grip(p) { ARM.carry = p; GANTRY.grip = true; putAt(p, HUB, V(GANTRY.x, GANTRY.h - 2.45, GANTRY.z)); p.where = 'arm'; play('mag'); }
function release(p, parent, pos, where, slot) { ARM.carry = null; GANTRY.grip = false; putAt(p, parent, pos); p.where = where; p.slot = slot; play('clunk'); }
function armJob(jobs, done) {
  const st = [{ k: 'call', f: () => { RAMP.target = 1; } }, { k: 'wait', d: 2.4 }];   // no roof hatch: the ramp
  for (const j of jobs) {
    // v2: to the ship the crane sets the pallet at the ramp's foot and the ramp draws it in; from the ship the ramp brings it out
    const v2in = j.where === 'hold', v2out = j.parent === HUB && j.from.y > 1;
    const foot = j2 => SHIP.localToWorld(V(j2.x, .0, V2.anchor.rampFoot.z));
    if (v2out) { const L = j.from.clone(), ll = SHIP.worldToLocal(L.clone()); st.push({ k: 'slide', p: j.p, dur: 3.2, pts: [ll.clone(), V(ll.x, 3.35, 34), V(ll.x, .02, V2.anchor.rampFoot.z)] }); j.from = foot(ll); }
    const w = v2in ? foot(j.pos) : j.w;
    st.push(
    { k: 'move', h: 13.5 }, { k: 'move', x: j.from.x, z: j.from.z }, { k: 'move', h: j.from.y + 2.45 }, { k: 'call', f: () => grip(j.p) }, { k: 'wait', d: .5 },
    { k: 'move', h: 13.5 }, { k: 'move', x: w.x, z: w.z }, { k: 'move', h: w.y + 2.45 },
    v2in ? { k: 'call', f: () => { release(j.p, HUB, HUB.worldToLocal(w.clone()), 'ramp', -1); } } : { k: 'call', f: () => { release(j.p, j.parent, j.pos, j.where, j.slot); ARM.done++; redrawAll(); } }, { k: 'wait', d: .4 });
    if (v2in) st.push({ k: 'slide', p: j.p, dur: 3.2, pts: [V(j.pos.x, .02, V2.anchor.rampFoot.z), V(j.pos.x, 3.35, 34), j.pos.clone()], end: () => { j.p.where = 'hold'; j.p.slot = j.slot; play('clunk'); ARM.done++; redrawAll(); } });
  }
  st.push({ k: 'move', h: 13 }, { k: 'move', x: 0, z: GPARK }, { k: 'call', f: () => { ROOF.target = 0; RAMP.target = 0; } }, { k: 'wait', d: 2.2 });
  ARM.q = st; ARM.step = null; ARM.done = 0; ARM.busy = true; ARM.after = done;
}
function armTick(dt) {
  if (!ARM.busy) return 0;
  if (!ARM.step) {
    ARM.step = ARM.q.shift();
    if (!ARM.step) { ARM.busy = false; const f = ARM.after; ARM.after = null; if (f) f(); return 0; }
    ARM.step.t = 0;
    if (ARM.step.k === 'call') { ARM.step.f(); ARM.step = null; return 0; }
  }
  const st = ARM.step; st.t += dt; let moving = 0;
  if (st.k === 'move') {
    let done = true;
    for (const a of ['x', 'z', 'h']) if (st[a] !== undefined) {
      const d = st[a] - GANTRY[a], vmax = a === 'h' ? 8 : 11, m = vmax * dt * Math.min(1, Math.abs(d) / 1.2 + .15);
      if (Math.abs(d) > .005) { GANTRY[a] += Math.sign(d) * Math.min(m, Math.abs(d)); done = false; moving = 1; } else GANTRY[a] = st[a];
    }
    if (done) ARM.step = null;
  } else if (st.k === 'wait' && st.t >= st.d) ARM.step = null;
  else if (st.k === 'slide') {   // v2: the ramp's mag strip draws a pallet up into its slot (or out of it), ship-local points
    const u = clamp(st.t / st.dur, 0, 1), n = st.pts.length - 1, f = u * n, i = Math.min(n - 1, Math.floor(f));
    if (st.p.g.parent !== SHIP) putAt(st.p, SHIP, st.pts[0]);
    st.p.g.position.copy(st.pts[i]).lerp(st.pts[i + 1], f - i); moving = 1;
    if (u >= 1) { if (st.end) st.end(); ARM.step = null; }
  }
  if (ARM.carry) ARM.carry.g.position.set(GANTRY.x, GANTRY.h - 2.45, GANTRY.z);
  return moving;
}

// ---------- clicks ----------
function click() {
  if (wristClick()) return;   // the band is up: the click is on its panel (06n)
  if (P.mode === 'cart') return cartClick();
  if (P.mode === 'walk' && TB.on) return tbClick();
  if (P.mode === 'seat') { if (FOCUS) return act(FOCUS.id); if (S.clamped && !flying()) say('F: встать'); return; }
  if (!FOCUS && LIFE.sip()) return;
  act(FOCUS && FOCUS.id);
}
function act(id) {
  if (!id) return;
  if (id === 'tb') return tbClick();
  if (TB.on && (id === 'seat' || id === 'cart') && !tbOff()) return say('Сначала поставь платформу');
  if (id.startsWith('btn:')) return button(id.slice(4));
  if (id.startsWith('seal:')) return seal(id.slice(5));
  if (LIFE[id]) return LIFE[id]();
  if (id === 'seat') return sit();
  if (id === 'cart') return grabCart();
  if (id === 'liftBtn') return liftButton();
  if (id === 'kiosk') return S.manifest ? say('Заказ 4471 уже взят') : button('take');
  if (id === 'console') return say(S.manifest === 2 ? 'На экране кнопка погрузки' : 'Сначала заказ и накладная');
  if (id === 'portTerm') return S.unloaded < palNeed() ? say('Терминал ждёт груз на лифте') : !S.receipt ? button('pay') : say(S.backTaken ? 'Обратный груз оформлен' : 'На экране: взять обратный груз');
}
function button(b) {
  play('click');
  if (b === 'take' && !S.manifest) {
    S.manifest = 2; wristRedraw(); play('chime');   // the contract and its e-manifest go straight to the wristband (06n), as in mobiGlas
    say('Заказ 4471 принят. Накладная на браслете: Tab, вкладка «Груз»');
  } else if (b === 'load' && S.manifest === 2 && S.loading === 0) {
    S.loading = 1;
    radio('dock', 'Док 2: К-12, открываю тебе верхний люк, манипулятор пошёл.');
    armJob(PAL.map((p, i) => ({ p, from: STACK[p.rack].clone(), w: SHIP.position.clone().add(HOLD[i]), parent: SHIP, pos: HOLD[i], where: 'hold', slot: i })), () => {
      S.loading = 2; redrawAll();
      radio('dock', 'Док 2: две платформы в трюме, люк закрыт. Подпиши приёмку на пульте.');
    });
  } else if ((b === 'clean' || b === 'clause') && S.loading === 2) {
    S.accept = b; S.loading = 3; S.tAccept = now; wristRedraw(); play('chime');
    const br = CONT.find(c => c.broken);
    radio('dock', b === 'clause' ? `Док 2: принято с оговоркой по пломбе ${br.id}. Груз твой, К-12.` : 'Док 2: принято без замечаний. Груз твой, К-12.');
    say('Приёмка подписана цифровой подписью К-12. Накладная на браслете');
  } else if (b === 'pay' && S.unloaded >= palNeed() && !S.receipt) pay();
  else if (b === 'back' && S.receipt && !S.backTaken) {
    S.backTaken = true;
    radio('port', 'Ковш: картриджи на складе. Вызови лифт кнопкой на стойке, поднимем по одной платформе.');
  }
  redrawAll();
}
function seal(id) {
  const c = CONT.find(x => x.id === id); S.sealSeen[id] = true; play('click');
  const late = S.loading === 3 ? ' Приёмка уже подписана.' : '';
  say(c.broken ? `Э-пломба ${c.seal}: в журнале вскрытие без кода, замок открывали в пути со склада. В накладной она целая.${late}` : `Э-пломба ${c.seal}: замок закрыт, журнал чистый, номер сходится с накладной.`);
  redrawAll();
}
function sit() {
  if (P.mode !== 'walk') return;
  SEATMOVE.from = camera.position.clone(); SEATMOVE.q = camera.quaternion.clone(); SEATMOVE.t = 0;
  P.mode = 'seat'; P.look.yaw = 0; P.look.pitch = S.power ? SEAT_REST : SEAT_DARK; play('seat');   // dark board: the eyes go to the switch strip
  if (!S.clamped) return;
  if (!S.power) say('Борт спит. Под экранами, справа на пульте: подними красный колпачок и щёлкни «Питание»');
  else say(S.where === 'hub' && S.loading < 3 ? 'Груз не принят: выход закроют. F: встать' : 'R или жёлтая кнопка «Диспетчер» на пульте: запрос');
}
function stand() {
  if (!S.clamped || S.beam || SNAP) { say('Встать можно на стоянке, когда сработали захваты'); play('deny'); return; }
  P.mode = 'walk'; P.pos.copy(SHIP.localToWorld(V(0, 1.25, -12.5).add(CK_OFF))); P.yaw = Math.PI; P.pitch = -.05; P.v.set(0, 0, 0); play('seat');   // behind the seat on the bridge (CKROOT)
}

// ---------- keys ----------
function onKey(c) {
  if (S.ended) return;
  if (mfdKey(c)) return;   // Left Alt + arrows, Q, E: the screens (06d, rule К-6)
  if (c === 'KeyZ' && P.mode === 'seat') { CKV.z = !CKV.z; play('click'); return; }   // free look on and off (rule К-1)
  if (c === 'Tab') return wristToggle();   // the wristband in every mode (06n)
  if (c === 'Escape' && FOOT.wristOn) return wristToggle(false);
  if (c === 'KeyH') { hud.keysT = now; $('keys').classList.remove('fade'); return; }   // the key hints on request (ПВ-033 Б-6): they fade again in 6 s
  if (c === 'KeyV') { PIP.off = !PIP.off; play('click'); return say(PIP.off ? 'Угловая камера скрыта. V: вернуть' : 'Угловая камера: показывать, когда нужна'); }
  if (c === 'KeyF') { if (P.mode === 'seat' && flying()) return;   // in flight F is held for the interaction cursor (06d)
    if (P.mode === 'seat') return stand(); if (P.mode === 'cart') { P.mode = 'walk'; play('click'); say('Пульт на ручке тележки'); return; } }
  if (c === 'KeyG' && P.mode === 'walk') return tbToggle();
  if (c === 'KeyE' && P.mode === 'walk') return act(FOCUS && FOCUS.id);
  if (P.mode !== 'seat') return;
  if (cmbKey(c)) return;   // 1/2/3 power, T target, B cargo drop (06j)
  if (c === 'KeyR') return radioCall();
  if (c === 'KeyJ') return corStart();
  if (c === 'KeyL') return beamStart(false);
}
function radioCall() {
  if (!S.power) { play('deny'); return say('Борт обесточен. Под экранами справа: колпачок, тумблер «Питание»'); }
  play('radio');
  const hubD = SHIP.position.distanceTo(V(0, 9, -40)), portD = SHIP.position.distanceTo(PORT_AT);
  if (S.cor && S.cor.ph === 'travel') return say('В прыжке связи нет');
  if (S.clamped) {
    if (S.where === 'hub') {
      if (S.trip !== 'out') return radio('hub', 'К-12, рейс закрыт. Отдыхай.');
      if (S.loading < 3) return radio('hub', 'К-12, груз не принят. Выход закрыт до подписи на пульте дока.');
      return depart('hub');
    }
    if (!S.receipt) return radio('port', 'К-12, сначала сдай груз: тележка, лифт, расчёт в терминале.');
    if (CART.s > CART.path.seg[2].s0 - .5) return radio('port', 'К-12, тележка у тебя в трюме. Выведи её, потом выход.');
    return depart('port');
  }
  if (S.trip === 'out' && portD < 3200) {
    if (S.landClear) return radio('port', 'К-12, площадка 3 твоя. Створ досмотра на оси подхода.');
    S.landClear = true; PADL.ff.material.uniforms.c.value.set(0x7fd8a0);
    return radio('port', 'К-12, Ковш. Площадка 3 в ангаре, через створ досмотра. Захваты сработают сами.');
  }
  if (S.trip === 'back' && hubD < 3200) {
    if (S.dockReq) return radio('hub', 'К-12, док 2 ждёт. Луч возьмёт тебя с 250 метров.');
    S.dockReq = true;
    return radio('hub', 'К-12, СТ-400. Док 2 свободен, луч возьмёт тебя с 250 метров.');
  }
  say('Диспетчер не отвечает: до станции далеко');
}
function depart(where) {
  S.clear = true; RAMP.target = 0;
  if (where === 'hub') radio('hub', 'К-12, выход разрешён. Граница зоны станции 2 км, синий буй Д-2. Дальше квантом.');
  else {
    const left = S.backTaken && S.backLoaded < 2;
    radio('port', left ? 'К-12, выход разрешён. Картриджи, что не догрузил, полетят следующим бортом.' : 'К-12, выход разрешён. Маяк на СТ-400 жёлтый, 760 метров по оси.');
  }
  later(2.2, () => {
    S.clamped = false; S.noClampUntil = now + 8; play('clamp', SHIP.localToWorld(V(0, -.2, 0))); SH.vel.set(0, 1.4, 0);
    if (where === 'port') { S.trip = 'back'; S.landed = false; }
    say('Захваты отпущены. W/S тяга, мышь: ручка, A/D, Space/C, Q/E');
  });
}

// ---------- flight ----------
function flyTick(dt) {
  const m = shipMass(), acc = THRUST / m * cmbThrustK();   // a damaged engine pushes less (06j)
  const inF = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0), inS = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), inU = (K.Space ? 1 : 0) - ((K.KeyC || K.ControlLeft) ? 1 : 0), inR = (K.KeyQ ? 1 : 0) - (K.KeyE ? 1 : 0);
  const q = SHIP.quaternion, qi = q.clone().invert();
  const lv = SH.vel.clone().applyQuaternion(qi);
  const near = S.where !== 'space';
  const inp = [inS, inU, -inF], mul = [.55, .6, 1], lim = [45, 45, near ? 60 : 240];
  ['x', 'y', 'z'].forEach((k, i) => {
    let a = acc * mul[i]; if (k === 'z' && inp[i] > 0) a *= .6;   // backward thrust is weaker
    if (inp[i]) lv[k] = clamp(lv[k] + inp[i] * a * dt, -lim[i], lim[i]);
    else { const d = Math.min(Math.abs(lv[k]), a * dt); lv[k] -= Math.sign(lv[k]) * d; }  // coupled: the ship kills drift itself
  });
  SH.thr = lerp(SH.thr, Math.max(0, inF) + Math.abs(inS) * .3 + Math.abs(inU) * .3, 1 - Math.exp(-dt * 6));
  SH.vel.copy(lv.applyQuaternion(q));
  // the stick drifts back to centre; heavier ship turns slower
  STICK.x *= Math.exp(-dt * .7); STICK.y *= Math.exp(-dt * .7);
  const dz = v => Math.abs(v) < .04 ? 0 : v;
  const rk = Math.pow(50 / m, .35);
  const want = V(-dz(STICK.y) * .8 * rk, -dz(STICK.x) * .8 * rk, inR * 1.1 * rk);
  SH.ang.lerp(want, 1 - Math.exp(-dt * 4));
  q.multiply(new T.Quaternion().setFromEuler(new T.Euler(SH.ang.x * dt, SH.ang.y * dt, SH.ang.z * dt, 'YXZ'))).normalize();
  moveShip(dt);
}
function floorUnder(p) {
  if (Math.abs(p.x) < BAY.cx + .5 && p.z > BAY.z0 - 2 && p.z < BAY.cz + .7 && p.y < 12 && Math.hypot(p.x, p.y - 9) < 60) return 0;
  const l = p.clone().sub(PORT_AT);
  if (Math.abs(l.x) < PG.cx && l.z > PG.cz0 + .5 && l.z < 40 && l.y < 13) return PORT_AT.y;
  return -1e9;
}
function solid(p) {
  if (p.z > BAY.z0 - 6 && p.z < 225 && Math.hypot(p.x, p.y - 9) < 55) {
    const inBay = Math.abs(p.x) < BAY.cx && p.y > -.02 && p.y < BAY.cy && p.z < BAY.cz;
    if (!inBay) return 'hub';
  }
  const l = p.clone().sub(PORT_AT);
  const inHangar = Math.abs(l.x) < PG.cx && l.y > -.02 && l.y < PG.cy && l.z > PG.cz0 && l.z < 17;
  const inMouth = Math.abs(l.x) < PG.mcx && l.y > -.02 && l.y < PG.mcy && l.z >= 17 && l.z < 80;
  if (inHangar || inMouth) {
    if (!S.landClear && l.z < 30 && l.z > 17) return 'field';
    return null;
  }
  if (l.x * l.x + (l.y / .78) ** 2 + (l.z + 150) ** 2 < 205 * 205) return 'port';
  if (Math.abs(l.x) < 28 && l.y > -4 && l.y < 26 && Math.abs(l.z) < 36) return 'port';
  return null;
}
function moveShip(dt) {
  const prev = SHIP.position.clone();
  SHIP.position.addScaledVector(SH.vel, dt);
  beltPush(dt);   // the rocks of the belt round the port (06p)
  const fl = floorUnder(SHIP.position);
  if (SHIP.position.y < fl) {
    const v = -SH.vel.y; SHIP.position.y = fl; SH.vel.y = 0; SH.vel.x *= Math.exp(-dt * 4); SH.vel.z *= Math.exp(-dt * 4);
    if (v > 6) hard('посадка', v); else if (v > 1.5) play('thud');
  }
  const s = solid(SHIP.position);
  if (s) {
    const v = SH.vel.length();
    SHIP.position.copy(prev);
    if (s === 'field') { SH.vel.set(0, 0, 6); if (!S.fieldWarn || now - S.fieldWarn > 5) { S.fieldWarn = now; radio('port', 'К-12, поле закрыто: площадка не назначена. R: запрос посадки.'); play('deny'); } return; }
    SH.vel.multiplyScalar(-.25);
    if (v > 6) hard('удар о ' + (s === 'hub' ? 'станцию' : 'скалу'), v); else if (v > 1) play('thud');
  }
}
function hard(what, v) {
  if (now - S.lastHard < 2) return; S.lastHard = now;
  play('thud'); SHAKE = Math.max(SHAKE, .9);
  const inHold = PAL.filter(p => p.where === 'hold').flatMap(p => p.cs);
  if (!inHold.length) { say(`Удар ${v.toFixed(1)} м/с: трюм пуст, обошлось`); return; }
  const c = inHold[Math.floor(Math.random() * inHold.length)]; c.cond = Math.max(0, c.cond - .2);
  S.hard.push(`${c.id}, ${what} ${v.toFixed(0)} м/с`);
  say(`Удар ${v.toFixed(1)} м/с: контейнер ${c.id} помят, при расчёте вычтут`);
}

// ---------- docking: clamps catch a slow ship over the spot; a beam on request ----------
function landingSpot() {
  if (S.trip === 'out' && S.landClear && !S.landed) return { at: PORT_AT.clone().add(DOCKOFF), ref: PORT_AT.clone(), name: 'port', mid: PORT_AT.clone().add(V(0, 5, 70)).add(DOCKOFF), em: PORT_AT.clone().add(V(0, 18.5, 28)).add(DOCKOFF) };
  if (S.trip === 'back' && S.dockReq && !S.docked) return { at: HUBDOCK.clone(), ref: V(0, 0, -6), name: 'hub', mid: HUBDOCK.clone().add(V(0, 4, -69)), em: HUBDOCK.clone().add(V(0, 17, -30)) };
  return null;
}
function dockTick() {
  if (S.clamped || S.beam || SNAP || now < S.noClampUntil) return;
  padHint();
  const sp = landingSpot(); if (!sp) return;
  const d = SHIP.position.clone().sub(sp.at);
  // the port's pad is the whole ring of red lamps (9.4 m): anywhere inside it the clamps catch the ship and pull it to the centre
  const r = sp.name === 'port' ? 8.6 : 5, h = Math.hypot(d.x, d.z);
  if (h < r && d.y < 1.6 && SH.vel.length() < 2.6) clampDown(sp);
  else if (sp.name === 'hub' && SHIP.position.distanceTo(sp.ref) < 245 && SH.vel.length() < 60) beamStart(true);
}
function beamStart(auto) {
  if (S.clamped || S.beam || S.cor) return;
  const sp = landingSpot();
  if (!sp) return say(S.trip === 'out' && !S.landClear ? 'Луч дают после разрешения на посадку: R' : 'Луча здесь нет');
  const d = SHIP.position.distanceTo(sp.ref);   // the beam's range counts from the dock's mouth side, the same for either ship
  if (d > 260) { if (!auto) say('Луч берёт с 250 м, сейчас ' + Math.round(d) + ' м'); return; }
  S.beam = { t: 0, dur: clamp(6 + d / 40, 6, 13), p0: SHIP.position.clone(), q0: SHIP.quaternion.clone(), sp };
  SH.vel.set(0, 0, 0); play('mag');
  radio(sp.name === 'hub' ? 'dock' : 'port', auto ? 'Док 2: луч взял К-12, руки с ручки.' : 'Ковш: луч взял К-12, ставим на площадку 3.');
}
function beamTick(dt) {
  const B = S.beam; B.t += dt; const u = clamp(B.t / B.dur, 0, 1), e = ease(u);
  const a = B.p0.clone().lerp(B.sp.mid, e), b = B.sp.mid.clone().lerp(B.sp.at, e);
  SHIP.position.copy(a.lerp(b, e));
  SHIP.quaternion.copy(B.q0).slerp(new T.Quaternion(), smooth(clamp(u / .6, 0, 1)));
  if (u >= 1) { const sp = B.sp; S.beam = null; clampDown(sp); }
}
// sitting on the port hangar's floor and nothing happens: say why, every few seconds while the ship rests there
function padHint() {
  if (S.trip !== 'out' || S.landed) return;
  const l = SHIP.position.clone().sub(PORT_AT);
  if (!(Math.abs(l.x) < PG.cx && l.z > PG.cz0 && l.z < 17 && l.y < 1.6)) return;
  const v = SH.vel.length(), h = Math.hypot(l.x - DOCKOFF.x, l.z - DOCKOFF.z);   // to the pad's centre
  if (S.padHintAt && now - S.padHintAt < 4) return;
  let msg = '';
  if (!S.landClear) msg = 'Захваты не работают без разрешения: R, запрос посадки';
  else if (h >= 8.6) msg = 'Площадка 3 в круге красных огней: до центра ' + h.toFixed(0) + ' м';
  else if (v >= 2.6) msg = 'Захваты ждут: скорость ' + v.toFixed(1) + ' м/с, нужно меньше 2,5';
  if (!msg) return;
  S.padHintAt = now; S.padHint = msg; say(msg);
}
function clampDown(sp) {
  S.clamped = true; SH.vel.set(0, 0, 0); SH.ang.set(0, 0, 0); STICK.x = STICK.y = 0;
  SNAP = { t: 0, p0: SHIP.position.clone(), q0: SHIP.quaternion.clone(), sp };
  play('clamp', SHIP.localToWorld(V(0, -.2, 0)));
}
function snapTick(dt) {
  SNAP.t += dt; const u = smooth(clamp(SNAP.t / 1.4, 0, 1));
  SHIP.position.copy(SNAP.p0).lerp(SNAP.sp.at, u); SHIP.quaternion.copy(SNAP.q0).slerp(new T.Quaternion(), u);
  if (u >= 1) { const sp = SNAP.sp; SNAP = null; landed(sp.name); }
}
function landed(name) {
  if (name === 'port') {
    S.landed = true; S.corDone.out = true; RAMP.target = 1;
    for (const l of PADL.list) l.material.color.set(0x7fd8a0).multiplyScalar(3);
    radio('port', 'К-12, захваты на площадке 3. Тележка у лифта, лифт уходит на склад водоочистки.');
    later(2, () => say('F: встать. Рампа опускается'));
  } else {
    S.docked = true;
    const jobs = BACK.filter(b => b.where === 'hold').map((b, i) => ({ p: b, from: SHIP.position.clone().add(HOLD[b.slot]), w: HUB_DROP[i].clone(), parent: HUB, pos: HUB_DROP[i], where: 'hub', slot: -1 }));
    if (jobs.length) { radio('dock', 'Док 2: К-12 на захватах. Снимаем картриджи.'); armJob(jobs, finish); }
    else { radio('dock', 'Док 2: К-12 на захватах.'); later(2, finish); }
  }
}
function finish() {
  S.hubPrice = { filt: S.portPrice.filt, src: 'борт К-12, только что' }; redrawAll();
  radio('hub', `СТ-400: цены Ковша на доске обновлены по твоему борту. Фильтры там теперь ${S.portPrice.filt}.`);
  later(4.5, () => { S.ended = true; endCard(); });
}

// ---------- the quantum drive (Star Citizen's Quantum Travel; HANDOVER item 7, QT in 03-port) ----------
// A jump: J starts the drive's spool (7 s) while you still fly; then calibration: hold the nose within 5° of the target's
// marker for 5 s (leave the cone and it starts over); then the jump, accelerating and braking along the leg. Two legs each
// way: the long one (40 million km, 150 s, the pirates pull you out of it) and a short one to the belt (8 s).
S.qLeg = { out: 0, back: 0 };
function corLeg() {
  const out = S.trip === 'out', leg = S.qLeg[S.trip] || 0;
  if (leg === 0) return { leg, b: out ? BEACON_HUB : BEACON_PORT, to: out ? QMID_OUT : QMID_BACK, from: out ? V(0, 9, 0) : PORT_AT, name: out ? 'луна Ковша' : 'СТ-400', dur: QT.dur1, sys: QT.sys1 };
  return { leg, b: out ? QMID_OUT : QMID_BACK, to: out ? DROP_PORT : DROP_HUB, from: null, name: out ? 'пояс Ковша' : 'подход к СТ-400', dur: QT.dur2, sys: QT.sys2 };
}
function qtFmt(m) { return m >= 1e9 ? (m / 1e9).toFixed(1).replace('.', ',') + ' млн км' : m >= 1e6 ? Math.round(m / 1e3).toLocaleString('ru-RU').replace(/ /g, ' ') + ' км' : m > 2000 ? (m / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(m) + ' м'; }
// how far the target is in the system's scale: the jumps stand for millions of km, the flying for itself
function qtRemain() {
  const L = corLeg(), C = S.cor;
  if (S.corDone[S.trip]) return null;
  const rest2 = L.leg === 0 ? QT.sys2 : 0;
  if (C && C.ph === 'travel') return (C.sys || L.sys) * (1 - ease(C.u)) + rest2;
  return L.sys + rest2;
}
function corCheck() {
  if (S.clamped || S.beam) return { ok: false, why: '' };
  if (S.cor) return { ok: false, why: '' };
  if (S.corDone[S.trip]) return { ok: false, why: 'прыжки позади' };
  const L = corLeg();
  if (L.from && SHIP.position.distanceTo(L.from) < QT.zone) return { ok: false, why: 'в зоне станции: до её границы ' + qtFmt(QT.zone - SHIP.position.distanceTo(L.from)) };
  if (SH.vel.length() > 150) return { ok: false, why: 'скорость выше 150' };
  return { ok: true, why: '' };
}
function corridorState() {
  const C = S.cor;
  if (C) return { text: C.ph === 'spool' ? 'привод: разгон' : C.ph === 'cal' ? 'калибровка ' + Math.round(100 * C.cal / QT.cal) + '%' : C.ph === 'held' ? 'выброшен из прыжка' : 'прыжок · ' + qtFmt(qtRemain() || 0), col: '#6DB3C0' };
  const c = corCheck(); return { text: c.ok ? 'J: квантовый прыжок · ' + corLeg().name : (c.why || '—'), col: c.ok ? '#7fd8a0' : '#f0b22e' };
}
function interdictPlan() { return S.risk === 'always' ? true : S.risk === 'never' ? false : S.trip === 'out' ? true : Math.random() < 1 / 3; }
function corStart() {
  if (S.cor && (S.cor.ph === 'spool' || S.cor.ph === 'cal')) { S.cor = null; play('click'); return say('Привод: прыжок отменён'); }
  const c = corCheck(); if (!c.ok) { say('Квантовый привод: ' + (c.why || 'недоступен')); play('deny'); return; }
  const L = corLeg();
  S.cor = { ph: 'spool', t: 0, leg: L.leg, a: SHIP.position.clone(), b: L.to.clone(), dir: L.to.clone().sub(SHIP.position).normalize(), u: 0, cal: 0, dur: L.dur, sys: L.sys,
    plan: L.leg === 0 && !S.intDone[S.trip] && interdictPlan(), q0: SHIP.quaternion.clone() };
  play('jump'); say('Квантовый привод: разгон. Нос на маркер «' + L.name + '»');
}
function qtAng() { return fwd().angleTo(S.cor.b.clone().sub(SHIP.position).normalize()) * 180 / Math.PI; }
function corTick(dt) {
  const C = S.cor; C.t += dt;
  if (C.ph === 'spool' || C.ph === 'cal') {
    flyTick(dt);   // the pilot still flies: aiming is the pilot's job (SC), the drive only spools and calibrates
    const ang = qtAng(); C.ang = ang;
    if (C.ph === 'spool' && C.t >= (C.spool0 || QT.spool)) { C.ph = 'cal'; C.t = 0; C.cal = 0; play('click'); }
    else if (C.ph === 'cal') {
      if (ang <= QT.cone) C.cal += dt; else { if (C.cal > .5) say('Калибровка сброшена: нос ушёл с маркера'); C.cal = 0; }
      if (C.cal >= QT.cal) { C.ph = 'travel'; C.t = 0; C.a.copy(SHIP.position); C.dir.copy(C.b).sub(C.a).normalize(); C.u = 0; C.q0.copy(SHIP.quaternion); play('jump'); SHAKE = .4; }
    }
  } else if (C.ph === 'travel') {
    const u0 = C.u; C.u = clamp(C.u + dt / C.dur, 0, 1);
    const m = new T.Matrix4().lookAt(V(), C.dir, V(0, 1, 0)), qt = new T.Quaternion().setFromRotationMatrix(m);
    SHIP.quaternion.copy(C.q0).slerp(qt, smooth(clamp(C.t / 1.5, 0, 1)));   // the drive holds the ship on the line
    const p = C.a.clone().lerp(C.b, ease(C.u));
    SH.vel.copy(p).sub(SHIP.position).divideScalar(Math.max(dt, 1e-3)); SHIP.position.copy(p);
    const uI = S.trip === 'out' ? .62 : .38;   // past the escort's patrol border (06j, DECISIONS.md)
    if (C.plan && u0 < uI && C.u >= uI) startInterdict();
    else if (C.u >= 1) arrive();
  }
}
function arrive() {
  const C = S.cor; S.cor = null; const L = corLeg();
  SH.vel.copy(C.dir).multiplyScalar(30); play('drop'); SHAKE = .5;
  if (L.leg === 0) { S.qLeg[S.trip] = 1; later(1.2, () => say(S.trip === 'out' ? 'Выход в 1 000 км от луны Ковша. J: прыжок к поясу' : 'Выход у СТ-400. J: прыжок к подходу')); return; }
  S.corDone[S.trip] = true;
  if (S.trip === 'out') later(1.2, () => say('Пояс Ковша. Иди между камнями к маяку, R: запросить посадку'));
  else later(1.2, () => say('СТ-400 впереди. R: запросить док'));
}

// ---------- interdiction: pirates pull the ship out of the corridor; the encounter itself lives in 06j-combat ----------
// the green ring is the way out: hold the nose on it and the corridor drive charges (run). S.interdict keeps the ring,
// the charge and the cone; the pirates, the guns, the damage and the outcomes are 06j's.
const ESC = new T.Group(); ESC.visible = false; scene.add(ESC);
{
  const r = new T.Mesh(new T.TorusGeometry(60, 2.2, 8, 64), glow(0x7fd8a0, 2.5)); ESC.add(r);
  ESC.core = lamp(ESC, 0, 0, 0, 0x7fd8a0, 140, 1.2);
}
const LOST = ['dropped', 'pirates', 'taken'];   // a pallet left to pirates (06j)
function contGone(c) { return PAL.some(p => LOST.includes(p.where) && p.cs.includes(c)); }
function startInterdict() {
  const C = S.cor; C.ph = 'held';
  const dir = C.dir, right = dir.clone().cross(V(0, 1, 0)).normalize();
  // the ring sits ahead and a little to the side: the way on toward the belt, not back
  const esc = dir.clone().multiplyScalar(Math.cos(.3)).addScaledVector(right, Math.sin(.3)).add(V(0, .1, 0)).normalize();
  S.interdict = { t: 0, charge: 0, esc, escAt: SHIP.position.clone().addScaledVector(esc, 1500), tele: null, right, dir, inCone: false, ang: 0 };
  SH.vel.copy(dir).multiplyScalar(70);
  PIRATE.visible = false;
  ESC.visible = true; ESC.position.copy(S.interdict.escAt); ESC.lookAt(SHIP.position);
  play('drop'); SHAKE = 1;
  cmbStart();
}
function interdictTick(dt) {
  const I = S.interdict; I.t += dt;
  if (CMB.tgt) PIRATE.position.copy(CMB.tgt.pos);          // the corner camera and the old hooks follow the current target
  const ang = fwd().angleTo(I.escAt.clone().sub(SHIP.position).normalize()) * 180 / Math.PI;
  I.ang = ang; I.inCone = ang < 7;
  cmbCharge(I, dt);
}

// ---------- the port scan on approach: seals against the manifest ----------
function scanTick() {
  if (S.trip !== 'out' || S.scan === 2 || S.cor) return;
  const l = SHIP.position.clone().sub(PORT_AT);
  if (S.scan === 0 && (l.distanceTo(V(0, 9, 320)) < 70 || l.length() < 380)) { S.scan = 1; S.scanT = now; play('scan'); radio('scan', 'Досмотр Ковша: сверяем пломбы К-12 с накладной, держи курс.'); }
  if (S.scan === 1 && now - S.scanT > 2.6) {
    S.scan = 2; const br = CONT.find(c => c.broken && !contGone(c));
    S.scanMsg = !br ? 'Пломбы совпадают с накладной. Проходи.' : S.accept === 'clause' ? `Пломба ${br.id} нарушена, оговорка в накладной есть. К борту претензий нет.` : `Пломба ${br.id} нарушена, а в накладной чисто. Вычет при расчёте.`;
    radio('scan', S.scanMsg);
  }
}

// ---------- the port: cart on a magnetic guide, a lift down to the plant's store ----------
function cartPath(L) {
  // v2: up its ramp to the hold floor at 2.7 (ship-local hinge z 34, slot z 25.8, shifted by DOCKOFF into the port's frame)
  const pts = [V(15, 0, 22), V(L, 0, 22), V(L, 0, 16.75), V(L, 2.7, 34 + DOCKOFF.z), V(L, 2.7, 25.8 + DOCKOFF.z)], seg = []; let tot = 0;
  for (let i = 0; i < 4; i++) { const len = pts[i].distanceTo(pts[i + 1]); seg.push({ a: pts[i], b: pts[i + 1], len, s0: tot }); tot += len; }
  return { L, seg, tot };
}
function cartAt(s, out = V()) {
  const pa = CART.path; s = clamp(s, 0, pa.tot);
  for (const g of pa.seg) if (s <= g.s0 + g.len + 1e-6) return out.copy(g.a).lerp(g.b, (s - g.s0) / g.len);
  return out.copy(pa.seg[3].b);
}
CART.path = cartPath(1.75); CART.s = 3.4; CART.v = 0; CART.load = null; CART.up = 1;
function wantedLane() {
  if (CART.load && !CART.load.back) return CART.path.L;
  if (CART.load && CART.load.back) { const i = [0, 1].find(holdFree); return i === undefined ? CART.path.L : HOLD[i].x; }
  const p = PAL.find(p => p.where === 'hold'); if (p) return HOLD[p.slot].x;
  const i = [0, 1].find(holdFree); return i === undefined ? CART.path.L : HOLD[i].x;
}
function cartTick(dt) {
  if (CART.s <= 13.4) { const L = wantedLane(); if (L !== CART.path.L) CART.path = cartPath(L); }
  const inp = P.mode === 'cart' ? (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0) : 0, vmax = CART.load ? 1.8 : 2.6;
  CART.v = lerp(CART.v, inp * vmax, 1 - Math.exp(-dt * 3));
  let s = CART.s + CART.v * dt;
  const foot = CART.path.seg[2].s0;
  const maxS = (S.landed && S.clamped && SH.ramp > .98) ? CART.path.tot : foot - 4.5;
  const minS = (S.lift.y < -.05 || S.lift.busy) ? 3.3 : 0;
  if (s > maxS) { s = maxS; CART.v = 0; } if (s < minS) { s = minS; CART.v = 0; }
  CART.s = s;
  const p = cartAt(s); CARTG.g.position.copy(p);
  CART.up = Math.min(1, CART.up + dt * 2.5);
  if (CART.load) CART.load.g.position.copy(p).add(V(0, .65 + .06 * smooth(CART.up), 0));
  const at = cartSpot();
  CARTG.mag.material.color.set(CART.load ? 0x7fd8a0 : at ? 0xf0b22e : 0xf08a4b).multiplyScalar(3);
  return Math.abs(CART.v);
}
function cartSpot() { return CART.s >= CART.path.tot - .3 ? 'slot' : CART.s <= .3 ? 'lift' : null; }
function grabCart() { if (P.mode !== 'walk') return; P.mode = 'cart'; RCAM.pos = null; RCAM.yaw = 0; RCAM.pitch = 0; play('click'); say('Пульт тележки в руке, вид с её мачты. W к кораблю, S к лифту, клик: магнитный захват, F: вернуть пульт'); }
function cartClick() {
  const at = cartSpot(), slot = HOLD.findIndex(h => h.x === CART.path.L);
  if (at === 'slot') {
    if (!CART.load) {
      const p = PAL.concat(BACK).find(p => p.where === 'hold' && p.slot === slot);
      if (!p) return say('В этом ряду трюма пусто');
      if (p.back) return say('Это картриджи на СТ-400, они остаются');
      return cartPick(p);
    }
    if (CART.load.back) { if (!holdFree(slot)) return say('Ряд занят'); return cartDropHold(slot); }
    return say('Фильтры везут на лифт: S');
  }
  if (at === 'lift') {
    if (CART.load && !CART.load.back) { if (S.lift.load) return say('На лифте уже груз'); return cartDropLift(); }
    if (!CART.load && S.lift.load && S.lift.load.back && !S.lift.busy) { const p = S.lift.load; S.lift.load = null; return cartPick(p); }
    return say(CART.load ? 'Картриджи едут в трюм: W' : 'На лифте пусто');
  }
  say('Захват работает в трюме и на лифте'); play('deny');
}
function cartPick(p) { CART.load = p; p.where = 'cart'; CART.up = 0; putAt(p, PORT, cartAt(CART.s).add(V(0, .65, 0))); play('mag', wpos(p.g)); redrawAll(); }
function cartDropHold(slot) {
  const p = CART.load; CART.load = null; putAt(p, SHIP, HOLD[slot]); p.where = 'hold'; p.slot = slot; play('clunk');
  if (p.back) { S.backLoaded++; say(S.backLoaded >= 2 ? 'Обе платформы в трюме. В кабину: R, выход' : 'Первая платформа в трюме. Следующая: кнопка лифта'); }
  redrawAll();
}
function cartDropLift() {
  const p = CART.load; CART.load = null; p.where = 'lift'; S.lift.load = p; putAt(p, PORT, V(15, S.lift.y + .65, 22)); play('clunk');
  say('Платформа на лифте. Отъедь с лифта (W), F: отпустить, кнопка на стойке'); redrawAll();
}
function liftButton() {
  const L = S.lift; play('click');
  if (L.busy) return say('Лифт в работе');
  if (CART.s < 3.0) { play('deny'); return say('Тележка на лифте: отведи её, потом кнопка'); }
  if (L.load && !L.load.back) { L.busy = true; L.ph = 'down'; L.t = 0; return; }
  if (!L.load && S.backTaken && BACK.some(b => b.where === 'port')) { L.busy = true; L.ph = 'fetch'; L.t = 0; return; }
  play('deny'); say(L.load ? 'Картриджи на лифте: забери тележкой' : S.unloaded < palNeed() ? 'Лифт пуст: привези платформу тележкой' : 'Лифт пуст');
}
function liftTick(dt) {
  const L = S.lift; if (!L.busy) { LIFT.g.position.y = L.y; return 0; }
  L.t += dt;
  const go = (from, to, dur) => { L.y = lerp(from, to, smooth(clamp(L.t / dur, 0, 1))); return L.t >= dur; };
  if (L.ph === 'down' && go(0, -8, 5)) {
    const p = L.load; L.load = null; if (p.g.parent) p.g.parent.remove(p.g); p.where = 'plant'; S.unloaded++; L.ph = 'up'; L.t = 0;
    if (S.unloaded >= palNeed()) { S.tDone = now; radio('port', palNeed() < 2 ? 'Склад водоочистки: платформа фильтров на месте, одной не хватает. Расчёт в терминале приёмки.' : 'Склад водоочистки: обе платформы фильтров на месте. Расчёт в терминале приёмки.'); }
    else radio('port', 'Склад: первая платформа на месте. Вези вторую.');
    redrawAll();
  } else if (L.ph === 'up' && go(-8, 0, 3)) { L.busy = false; L.y = 0; }
  else if (L.ph === 'fetch' && go(0, -8, 3)) { const b = BACK.find(b => b.where === 'port'); b.where = 'lift'; L.load = b; putAt(b, PORT, V(15, -8 + .65, 22)); L.ph = 'rise'; L.t = 0; }
  else if (L.ph === 'rise' && go(-8, 0, 5)) { L.busy = false; L.y = 0; say('Картриджи на лифте: тележкой в трюм'); }
  LIFT.g.position.y = L.y;
  if (L.load) L.load.g.position.set(15, L.y + .65, 22);
  return 1;
}

// ---------- the receipt and what the haul changes ----------
function pay() {
  S.receipt = calcReceipt(); S.wallet += S.receipt.total;
  S.receiptTaken = true; S.receiptSeen = false; wristRedraw(); play('chime');   // the settlement goes to the wristband's contract tab (06n)
  S.after = 1; S.afterT = now;
  say('Расчёт на браслете: Tab, вкладка «Контракт»');
  later(2.5, () => radio('plant', 'Водоочистка Ковша: фильтры в стойках, запускаем контуры.'));
  later(9, () => radio('plant', 'Вода пошла. Спасибо, К-12. Цену на доске порта пересчитали.'));
}
function afterTick() {
  if (S.after !== 1) return;
  const k = clamp((now - S.afterT - 2) / 12, 0, 1);
  if (Math.abs(k - PLANT.k) > .02 || k === 1) { PLANT.k = k; SCR.portBoard.userData.tex.redraw(); }
  if (k >= 1) { S.after = 2; redrawAll(); radio('port', 'Ковш: есть обратный груз на СТ-400, отработанные картриджи. Возьмёшь в терминале.'); }
}
