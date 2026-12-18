
// ================= radio, the visor line, the objective, the waypoint =================
const WHO = { esc1: 'СОКОЛ-1 · ЭСКОРТ', esc2: 'СОКОЛ-2 · ЭСКОРТ', traf: 'ОБЩИЙ КАНАЛ', hub: 'ДИСПЕТЧЕР СТ-400', dock: 'ДОК 2 · СТ-400', port: 'ДИСПЕТЧЕР КОВША', scan: 'ДОСМОТР КОВША', plant: 'ВОДООЧИСТКА КОВША', pirate: 'НЕИЗВЕСТНЫЙ БОРТ', pirB: 'БОЦМАН · «ЖАДНЫЙ»', pirS: 'ШНЫРЬ', pirR: 'РЖАВЫЙ', self: 'К-12' };
const COMMS = { q: [], cur: null, until: 0, at: 0 }, RLOG = [], SLOG = [];
// ctx 'fight': the line belongs to the interdiction and is dropped, or cut, the moment the fight is over
function radio(who, text, ctx) { COMMS.q.push({ who, text, ctx }); RLOG.push(WHO[who] + ': ' + text); }
const stale = m => m.ctx === 'fight' && !S.interdict;
let LINE_UNTIL = 0;
function say(text) { SLOG.push(text); const l = $('line'); l.textContent = text; l.hidden = false; LINE_UNTIL = now + 4.5; }
function commsTick() {
  COMMS.q = COMMS.q.filter(m => !stale(m));
  if (COMMS.cur && stale(COMMS.cur)) COMMS.until = Math.min(COMMS.until, COMMS.at + 1.2);
  if (COMMS.cur && now < COMMS.until) return;
  if (COMMS.q.length) {
    COMMS.cur = COMMS.q.shift(); COMMS.at = now; COMMS.until = now + clamp(1.6 + COMMS.cur.text.length * .05, 2.8, 6.5);
    $('commsW').textContent = WHO[COMMS.cur.who]; $('commsT').textContent = COMMS.cur.text;
    const c = $('comms'); c.hidden = false; c.classList.add('on'); play(COMMS.cur.who === 'self' ? 'chime' : 'radio');
  } else if (COMMS.cur) { COMMS.cur = null; $('comms').classList.remove('on'); }
}
const port = (x, y, z) => PORT_AT.clone().add(V(x, y, z));
const seatAt = () => SHIP.localToWorld(V(0, 2, -13.8));
const holdW = () => SHIP.localToWorld(V(0, 2.4, 5.5));
function tbSteps(back) {
  const st = back ? '9 · обратный груз' : '6 · разгрузка', lift = port(15, 1, 22), btn = port(18, 1.2, 19.5);
  if (back) {
    if (TB.load) return { s: st, t: 'Неси в свободный ряд трюма', i: 'Клик, когда загорится зелёный контур', at: holdW() };
    if (S.lift.load && S.lift.load.back) return { s: st, t: 'Лучом: картриджи с лифта', i: 'Наведи и клик', at: lift };
    if (BACK.some(b => b.where === 'floor')) return { s: st, t: 'Лучом: картриджи с пола ангара', i: '', at: null };
    return { s: st, t: 'Кнопка лифта на стойке', i: 'G: убрать луч, E: нажать кнопку', at: btn };
  }
  if (S.lift.load) return { s: st, t: 'Кнопка лифта на стойке', i: 'G: убрать луч, E: нажать. Лифт спустит платформу на склад', at: btn };
  if (TB.load) return { s: st, t: 'Неси на лифт', i: 'Зелёный контур над площадкой лифта, клик: поставить', at: lift };
  if (PAL.some(p => p.where === 'floor')) return { s: st, t: 'Лучом: платформа на полу ангара', i: 'Наведи и клик', at: null };
  return { s: st, t: 'Лучом: платформа в трюме', i: 'Наведи на неё и клик. Колесо: ближе, дальше', at: holdW() };
}
function cartSteps(back) {
  const st = back ? '9 · обратный груз' : '6 · разгрузка';
  if (S.lift.busy) return { s: st, t: back ? 'Лифт поднимает картриджи' : 'Лифт везёт платформу на склад', i: 'Около 5 секунд', at: null };
  if (TB.on || TB.load || PAL.concat(BACK).some(p => p.where === 'floor')) return tbSteps(back);
  const cartAtW = port(CARTG.g.position.x, 1.3, CARTG.g.position.z + 2.85);
  if (back) {
    if (S.lift.load && S.lift.load.back) { if (P.mode !== 'cart') return { s: st, t: 'Возьмись за тележку', i: 'Картриджи ждут на лифте. Или G: тяговый луч', at: cartAtW }; return { s: st, t: 'S: на лифт под платформу, клик: захват', i: '', at: port(15, 1, 22) }; }
    if (CART.load) return { s: st, t: 'W: в трюм, клик: поставить в ряд', i: 'Направляющая ведёт в свободный ряд', at: null };
    return { s: st, t: 'Кнопка лифта на стойке', i: P.mode === 'cart' ? 'F: вернуть пульт' : 'Лифт поднимет следующую платформу', at: port(18, 1.2, 19.5) };
  }
  if (S.lift.load) return { s: st, t: CART.s < 3 ? 'W: отъедь с лифта' : 'Кнопка лифта на стойке', i: P.mode === 'cart' ? 'F: вернуть пульт' : 'Лифт спустит платформу на склад водоочистки', at: port(18, 1.2, 19.5) };
  if (P.mode !== 'cart') return { s: st, t: 'Возьмись за тележку у лифта', i: 'Клик по ручке. Или G: тяговый луч, неси сам', at: cartAtW };
  if (!CART.load) return { s: st, t: 'W: в трюм под платформу, клик: захват', i: 'Синяя направляющая сама ведёт в нужный ряд', at: null };
  return { s: st, t: 'S: к лифту, клик: поставить', i: '', at: port(15, 1, 22) };
}
function flightObj(stepCor, stepApp) {
  if (S.interdict) return cmbObjective(stepCor);
  const L = corLeg(), C = S.cor;
  if (C && C.ph === 'spool') return { s: stepCor, t: 'Привод: разгон · ' + L.name, i: 'Наведи нос на маркер цели', at: C.b, far: 1 };
  if (C && C.ph === 'cal') return { s: stepCor, t: 'Калибровка · ' + Math.round(100 * C.cal / QT.cal) + '%', i: 'Держи нос на маркере, до ' + QT.cone + '°. Сейчас ' + Math.round(C.ang || 0) + '°', at: C.b, far: 1 };
  if (C) return { s: stepCor, t: 'Квантовый прыжок · ' + L.name, i: qtFmt(qtRemain() || 0) + ' до цели', at: null };
  if (!S.corDone[S.trip]) { const c = corCheck(); return { s: stepCor, t: c.ok ? 'J: квантовый прыжок · ' + L.name : 'К границе зоны станции', i: c.ok ? (L.leg ? 'Короткий прыжок, потом руками через пояс' : 'Разгон 7 с, калибровка 5 с носом на маркер') : c.why, at: c.ok ? L.to : L.b, far: c.ok ? 1 : 0 }; }
  return null;
}
function objective() {
  if (S.ended) return { s: 'рейс закрыт', t: 'Фильтры в Ковше, цены на СТ-400 обновлены', i: '', at: null };
  { const b = bdObjective(); if (b) return b; }   // wave 3: the boarding, on foot or in the seat (06l)
  if (S.trip === 'out' && !S.landed) {
    if (!S.manifest) return { s: '1 · заказ', t: 'Возьми заказ на фильтры для Ковша', i: 'Терминал под доской заказов, кнопка на экране', at: V(-15.55, 1.55, 12) };
    if (S.loading === 0) return TB.on ? { s: '2 · погрузка', t: 'Лучом: платформа со стеллажа', i: 'Стеллаж справа от корабля. Или G: убрать луч, пульт дока', at: V(12.1, 1.5, -1) } : { s: '2 · погрузка', t: 'Пульт дока 2: погрузка', i: 'Пульт за кормой корабля. Или G: тяговый луч, грузишь сам', at: V(-5.6, 1.4, 12.75) };
    if (S.loading === 1 && S.beamLoad) { const n = PAL.filter(p => p.where === 'hold').length; return TB.load ? { s: '2 · погрузка', t: 'Неси в свободный ряд трюма', i: 'В трюме ' + n + ' из 2. Клик у зелёного контура', at: holdW() } : { s: '2 · погрузка', t: TB.on ? 'Лучом: следующая платформа со стеллажа' : 'G: тяговый луч', i: 'В трюме ' + n + ' из 2', at: V(12.1, 1.5, -1) }; }
    if (S.loading === 1) return { s: '2 · погрузка', t: 'Манипулятор грузит через верхний люк', i: 'Пока он работает, можно осмотреть пломбы на дверях контейнеров', at: null };
    if (S.loading === 2) return { s: '2 · приёмка', t: 'Подпиши приёмку на браслете', i: 'Tab, вкладка «Груз». Нарушенную пломбу можно записать оговоркой, если её заметил', at: null };
    if (P.mode !== 'seat') return { s: '3 · вылет', t: 'В рубку: рампа, дверь в носу трюма, жилой модуль', i: 'Клик по креслу: сесть', at: seatAt() };
    if (!S.power) return { s: '3 · вылет', t: 'Включи питание борта', i: 'Под экранами, справа на пульте: подними красный колпачок, щёлкни тумблер', at: SHIP.localToWorld(V(.37, 2.18, -14.57)) };
    if (S.clamped) return { s: '3 · вылет', t: S.clear ? 'Захваты отпускают' : 'R или жёлтая кнопка: запрос диспетчеру', i: S.clear ? '' : 'Мышь: оглядеться', at: null };
    const f = flightObj('4 · квант'); if (f) return f;
    if (!S.landClear) return { s: '5 · подход', t: 'R: запросить посадку у Ковша', i: 'Диспетчер слышит с 3 км', at: port(0, 9, 32) };
    return { s: '5 · подход', t: 'Площадка 3 в ангаре', i: 'Сядь в круг красных огней медленнее 2,5 м/с, захваты сработают сами. L: посадочный луч с 250 м', at: port(0, 2, 0) };
  }
  if (S.trip === 'out') {
    if (S.unloaded < palNeed()) { if (P.mode === 'seat') return { s: '6 · разгрузка', t: 'F: встать', i: 'Рампа опущена, тележка у лифта', at: null }; return cartSteps(false); }
    if (!S.receipt) return { s: '7 · расчёт', t: 'Терминал приёмки: получить расчёт', i: 'У стены справа от лифта', at: port(19.45 + PW, 1.5, 13) };
    if (S.after < 2) return { s: '8 · последствия', t: 'Водоочистка за окном слева, доска цен справа', i: 'Расчёт на браслете: Tab, вкладка «Контракт»', at: port(-22 - PW, 8, -6) };
    if (S.backTaken && S.backLoaded < 2 && BACK.some(b => b.where !== 'hold')) return cartSteps(true);
    if (P.mode !== 'seat') return { s: '9 · обратный рейс', t: S.backTaken ? 'В кабину, кресло' : 'Взять обратный груз или лететь пустым', i: S.backTaken ? '' : 'Терминал приёмки, или кресло и R', at: S.backTaken ? seatAt() : port(19.45 + PW, 1.5, 13) };
    return { s: '9 · обратный рейс', t: S.clear ? 'Захваты отпускают' : 'R: запросить выход у Ковша', i: '', at: null };
  }
  if (!S.clamped || S.beam || SNAP) {
    if (S.beam) return { s: '10 · возвращение', t: 'Луч ведёт К-12 в док', i: 'Руки с ручки', at: null };
    const f = flightObj('10 · квант'); if (f) return f;
    if (!S.dockReq) return { s: '10 · возвращение', t: 'R: запросить док у СТ-400', i: '', at: V(0, 9, -40) };
    return { s: '10 · возвращение', t: 'К доку 2: луч возьмёт с 250 м', i: 'Или зайди сам: захваты ниже 1,5 м на скорости до 2,5', at: V(0, 9, -40) };
  }
  return { s: '10 · возвращение', t: S.docked ? 'Манипулятор снимает картриджи' : 'Захваты', i: '', at: null };
}
function navTarget() {
  const o = objective(); if (!o.at) return null;
  if (o.far) return { name: o.t.replace(/^[A-ZА-Я]: /, '').slice(0, 26), at: o.at, far: qtRemain() };
  return { name: o.t.replace(/^[A-ZА-Я]: /, '').slice(0, 26), at: o.at };
}
let OBJ_KEY = '';
const _v = V();
function hud(dt) {
  const o = objective(), key = o.s + o.t + o.i;
  if (key !== OBJ_KEY) {
    const el = $('obj'); el.hidden = P.mode === 'seat';
    if (OBJ_KEY && OBJ_KEY.split('·')[0] !== key.split('·')[0]) { el.classList.remove('new'); void el.offsetWidth; el.classList.add('new'); }
    OBJ_KEY = key; el.innerHTML = `<small>${o.s.toUpperCase()}</small><b>${o.t}</b>${o.i ? `<i>${o.i}</i>` : ''}`;
    hud.objT = now; el.classList.remove('mini');
  }
  { const inSeat = P.mode === 'seat'; $('obj').hidden = inSeat; $('comms').style.visibility = inSeat ? 'hidden' : '';   // in the seat the task and the radio live on the hologram and the comm screen, never on the glass
    if (inSeat !== hud.seatWas) { hud.seatWas = inSeat; if (!inSeat) OBJ_KEY = ''; } }
  { const mini = now - (hud.objT || 0) > 8; const el = $('obj'); if (el.classList.contains('mini') !== mini) el.classList.toggle('mini', mini); }   // folds to its title after 8 s
  const wp = $('wp');
  if (o.at && !S.ended && !FOOT.wristOn) {   // the band's route tab has the distance while it is up
    const st = $('view').getBoundingClientRect ? $('view').getBoundingClientRect() : { width: 1280, height: 720 };
    _v.copy(o.at).project(camera); let x = _v.x, y = _v.y; const behind = _v.z > 1;
    if (behind) { x = -x; y = -y; }
    const edge = behind || Math.abs(x) > .92 || Math.abs(y) > .9;
    if (edge) { const m = Math.max(Math.abs(x) / .92, Math.abs(y) / .88, 1e-3); x /= m; y /= m; if (behind && Math.abs(y) < .88) y = -.88; }
    wp.hidden = false; wp.classList.toggle('edge', edge);
    wp.style.left = ((x * .5 + .5) * st.width) + 'px'; wp.style.top = ((-y * .5 + .5) * st.height) + 'px';
    const d = o.at.distanceTo(camera.position), far = o.far ? qtRemain() : null;   // a jump target: the system's scale
    $('wpL').textContent = far ? qtFmt(far) : d > 2000 ? (d / 1000).toFixed(1) + ' км' : Math.round(d) + ' м';
  } else wp.hidden = true;
  const f = $('focus');
  if (FOCUS) { f.hidden = false; f.textContent = FOCUS.name; $('cross').classList.add('on'); } else { f.hidden = true; $('cross').classList.remove('on'); }
  if (LINE_UNTIL && now > LINE_UNTIL) { $('line').hidden = true; LINE_UNTIL = 0; }
  commsTick();
  const mode = flying() || (P.mode === 'seat' && (S.cor || S.beam)) ? 'fly' : P.mode === 'seat' ? 'seat' : P.mode === 'walk' && TB.on ? 'tbeam' : P.mode;
  // the key hints show for a few seconds after each change of mode, then fade out so they never sit over the screens;
  // H shows them again (06-flow onKey)
  const kb = $('keys'); if (hud.keysT === undefined) hud.keysT = now;
  if (mode !== hud.mode) { hud.keysT = now; kb.classList.remove('fade'); }
  else if (now - hud.keysT > 6) kb.classList.add('fade');
  if (mode !== hud.mode) {
    hud.mode = mode;
    $('kctx').innerHTML = {
      walk: '<b>WASD</b> идти <b>Shift</b> быстрее <b>клик</b> или <b>E</b> взять, нажать <b>Tab</b> браслет <b>G</b> тяговый луч',
      tbeam: '<b>тяговый луч</b> <b>клик</b> поднять, поставить у зелёного контура <b>колесо</b> ближе, дальше <b>G</b> убрать <b>WASD</b> идти',
      cart: '<b>пульт</b> <b>W/S</b> вдоль направляющей <b>мышь</b> камера мачты <b>клик</b> магнитный захват <b>F</b> вернуть пульт',
      seat: '<b>клик</b> тумблеры на планке под экранами <b>R</b> диспетчер <b>F</b> встать <b>мышь</b> оглядеться <b>Tab</b> браслет',
      fly: '<b>W/S</b> тяга <b>мышь</b> ручка <b>F</b> рука: курсор, колесо приближает, ПКМ фокус <b>Z</b> или <b>ПКМ</b> вертеть головой <b>ЛКМ</b> огонь <b>P</b> оружие <b>1/2/3</b> питание: бой, щит, бег <b>T</b> цель <b>B</b> сброс <b>A/D</b> стрейф <b>Space/C</b> вверх, вниз <b>Q/E</b> крен <b>R</b> диспетчер <b>J</b> квантовый прыжок <b>L</b> луч <b>V</b> угловая камера <b>Tab</b> браслет'
    }[mode] || '';
  }
  // flight readout and the virtual stick
  const fl = $('fly'), sk = $('stick');
  if (P.mode === 'seat' && !S.clamped && !holoOn() && !FOOT.wristOn) {
    fl.hidden = false; sk.hidden = !flying();
    const m = shipMass(), sp = S.cor && S.cor.ph === 'travel' ? '—' : SH.vel.length().toFixed(0);
    fl.innerHTML = `<b>${sp}</b> м/с <span>масса ${m.toFixed(1).replace('.', ',')} т · разгон ${(THRUST / m).toFixed(1).replace('.', ',')} м/с²</span>`;
    $('stickDot').style.transform = `translate(${STICK.x * 30}px, ${STICK.y * 30}px)`;
  } else { fl.hidden = true; sk.hidden = true; }
  const ch = $('charge');
  if (S.cor && (S.cor.ph === 'spool' || S.cor.ph === 'cal') && !holoOn()) {   // the drive's spool and calibration on the same bar
    ch.hidden = false; const C = S.cor, k = C.ph === 'spool' ? clamp(C.t / (C.spool0 || QT.spool), 0, 1) : clamp(C.cal / QT.cal, 0, 1);
    $('chargeFill').style.width = Math.round(k * 100) + '%'; ch.classList.toggle('in', C.ph === 'cal' && (C.ang || 99) <= QT.cone); ch.classList.toggle('tele', false);
    $('chargeL').textContent = C.ph === 'spool' ? 'ПРИВОД: РАЗГОН' : (C.ang || 99) <= QT.cone ? 'КАЛИБРОВКА' : 'НОС НА МАРКЕР: ' + Math.round(C.ang || 0) + '°';
  } else if (S.interdict && !holoOn()) {
    ch.hidden = false; $('chargeFill').style.width = Math.round(S.interdict.charge * 100) + '%';
    ch.classList.toggle('in', S.interdict.inCone); ch.classList.toggle('tele', !!S.interdict.tele);
    $('chargeL').textContent = S.interdict.tele ? 'ЗАЛП: СТРЕЙФ' : S.interdict.inCone ? 'ЗАРЯД ПРИВОДА' : 'НОС НА КОЛЬЦО: ' + Math.round(S.interdict.ang || 0) + '°';
  } else ch.hidden = true;
  FLASH = Math.max(0, FLASH - dt * 2); $('flash').style.opacity = FLASH * .55;
}
function endCard() {
  const R = S.receipt || calcReceipt();
  const lines = R.lines.map(l => `<tr><td>${l[0]}</td><td>${l[1] > 0 ? '+' : l[1] < 0 ? '−' : ''}${fmt(Math.abs(l[1]))}</td></tr>`).join('');
  $('endB').innerHTML = `<table class="rc">${lines}<tr class="tot"><td>Итого за фильтры</td><td>${fmt(R.total)} кр</td></tr></table>
    <p>Время от подписи до склада: ${mmss(R.time)} при норме 15:00. ${S.backLoaded >= 2 ? 'Картриджи довезены на СТ-400: ещё 1 400 кр по следующей накладной.' : 'Обратно летел пустым.'}</p>
    <p>Фильтры в Ковше: 312 → ${S.portPrice.filt} кр. На доске СТ-400 эта цена появилась, только когда ты её привёз.</p>`;
  $('end').hidden = false; if (!TEST && document.exitPointerLock) document.exitPointerLock();
}

// ================= checkpoints =================
const CPS = [['start', 'Доска заказов'], ['load', 'Погрузка в доке'], ['seat', 'В кресле, груз принят'], ['corr', 'Перед прыжком 1'], ['jump', 'В прыжке 1'], ['mid', 'Перед прыжком 2'], ['intercept', 'Перехват пиратов'], ['board-win', 'Абордаж: на пирата'], ['board-lose', 'Абордаж: оборона'], ['approach', 'Подход к Ковшу'], ['unload', 'Разгрузка тележкой'], ['receipt', 'Расчёт и последствия'], ['back', 'Обратный рейс'], ['v2', 'К-12: осмотр в космосе']];
function cpLoaded() { PAL.forEach((p, i) => { putAt(p, SHIP, HOLD[i]); p.where = 'hold'; p.slot = i; }); S.manifest = 2; S.loading = 2; }
function cpAccepted() { cpLoaded(); S.loading = 3; S.accept = 'clean'; S.tAccept = now - 120; }
function qtFace(p) { SHIP.lookAt(SHIP.position.clone().sub(p.clone().sub(SHIP.position))); }   // the nose (-z) toward p
function cpFly(pos) { S.clamped = false; S.clear = true; RAMP.target = 0; SH.ramp = 0; P.mode = 'seat'; SHIP.position.copy(pos); SHIP.quaternion.identity(); }
function cpAtPort() {
  cpAccepted(); S.corDone.out = true; S.intDone.out = true; S.scan = 2; S.landClear = true; S.landed = true; S.clamped = true; S.clear = false;
  SHIP.position.copy(PORT_AT).add(DOCKOFF); SHIP.quaternion.identity(); SH.ramp = 1; RAMP.target = 1; S.tAccept = now - 300;
  for (const l of PADL.list) l.material.color.set(0x7fd8a0).multiplyScalar(3);
  PADL.ff.material.uniforms.c.value.set(0x7fd8a0);
}
function applyCheckpoint(cp) {
  if (TB.load) { tbSee(TB.load, false); TB.load = null; } tbOff();
  if (cp === 'load') { S.manifest = 2; P.pos.set(-5.6, 0, 15.3); P.yaw = 0; P.pitch = -.25; }
  else if (cp === 'seat') { cpAccepted(); P.mode = 'seat'; }
  else if (cp === 'corr') { cpAccepted(); cpFly(BEACON_HUB.clone()); SH.vel.set(0, 0, 0); qtFace(QMID_OUT); }   // at the zone's edge, the nose near the moon's marker
  else if (cp === 'jump' || cp === 'intercept' || /^board-/.test(cp)) {   // in the long jump; ?start=intercept: a breath before the pirates pull K-12 out
    cpAccepted(); cpFly(BEACON_HUB.clone()); const a = SHIP.position.clone(), dir = QMID_OUT.clone().sub(a).normalize();
    S.cor = { ph: 'travel', t: 2, leg: 0, a, b: QMID_OUT.clone(), dir, u: cp === 'jump' ? .3 : .6, cal: 0, dur: QT.dur1, sys: QT.sys1, plan: true, q0: SHIP.quaternion.clone() };
    SHIP.position.copy(a).lerp(S.cor.b, ease(S.cor.u)); qtFace(QMID_OUT); S.cor.q0.copy(SHIP.quaternion); S.tAccept = now - 60;
  }
  else if (cp === 'mid') { cpAccepted(); S.intDone.out = true; S.qLeg.out = 1; cpFly(QMID_OUT.clone()); SH.vel.set(0, 0, 0); qtFace(DROP_PORT); }
  else if (cp === 'approach') { cpAccepted(); S.corDone.out = true; S.intDone.out = true; S.qLeg.out = 1; cpFly(DROP_PORT.clone()); qtFace(port(0, 9, 230)); SH.vel.copy(fwd()).multiplyScalar(35); }
  else if (cp === 'unload') { cpAtPort(); P.mode = 'walk'; P.pos.copy(port(11.8, 0, 26.6)); P.yaw = 0; P.pitch = -.2; }
  else if (cp === 'receipt') {
    cpAtPort(); for (const p of PAL) { if (p.g.parent) p.g.parent.remove(p.g); p.where = 'plant'; } S.unloaded = 2; S.tDone = now;
    P.mode = 'walk'; P.pos.copy(port(17.3 + PW, 0, 13)); P.yaw = -Math.PI / 2; P.pitch = -.15;
  }
  else if (cp === 'v2') {   // the K-12 to look round: held still in open space, the pilot on the bridge; F stands up, the decks
    // and the lifts can be walked (the ship counts as clamped: nothing flies), the docks are not built for it yet
    cpAccepted(); cpFly(V(0, 9, -1100)); SH.vel.set(0, 0, 0); S.clamped = true; S.landed = false; P.mode = 'seat'; P.look.yaw = 0; P.look.pitch = SEAT_REST;
  }
  else if (cp === 'back') {
    cpAtPort(); for (const p of PAL) { if (p.g.parent) p.g.parent.remove(p.g); p.where = 'plant'; } S.unloaded = 2; S.tDone = now - 200;
    S.receipt = calcReceipt(); S.wallet += S.receipt.total; S.after = 2; PLANT.k = 1; S.backTaken = true;
    BACK.forEach((b, i) => { putAt(b, SHIP, HOLD[i]); b.where = 'hold'; b.slot = i; }); S.backLoaded = 2;
    S.receiptTaken = true; S.receiptSeen = true; P.mode = 'seat';
  }
  if (!['start', 'load', 'seat'].includes(cp)) { S.power = true; POWER.sw = 1; POWER.swT = 1; POWER.guard = POWER.guardT = 1; }
  if (P.mode === 'seat') { P.look.yaw = 0; P.look.pitch = S.power ? SEAT_REST : SEAT_DARK; }
  redrawAll(); SCR.portBoard.userData.tex.redraw();
  storySync();
  if (/^board-/.test(cp)) boardCheckpoint(cp);   // wave 3 (06l): straight into the interception, then to the boarding
}

// ================= effects =================
const STREAK = (() => {
  const N = 420, pos = new Float32Array(N * 6), base = [], r = rng(17);
  for (let i = 0; i < N; i++) { const a = r() * Math.PI * 2, rr = 25 + r() * 260; base.push([Math.cos(a) * rr, Math.sin(a) * rr, r() * 1600]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
  const m = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0x9fd6ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
  m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, base, pos, off: 0, k: 0 };
})();
const BEAMFX = new T.Mesh(new T.CylinderGeometry(2.2, 9, 1, 24, 1, true), new T.MeshBasicMaterial({ color: 0x6db3c0, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
BEAMFX.geometry.translate(0, .5, 0); BEAMFX.geometry.rotateX(Math.PI / 2); BEAMFX.visible = false; scene.add(BEAMFX);
function fx(dt) {
  const t = now;
  vibeTick(dt);
  for (const b of blinkers) b.b.visible = ((t / b.per + b.ph) % 1) < .14;
  if (HUBFF.m) HUBFF.m.material.uniforms.t.value = t; if (PADL.ff) PADL.ff.material.uniforms.t.value = t;
  if (HUBRING.g) HUBRING.g.rotation.z += dt * .018;
  // roof doors, ramp
  SH.roofA = clamp(SH.roofA + Math.sign(ROOF.target - SH.roofA) * dt * .5, 0, 1);
  for (const r of SH.roof) r.piv.rotation.z = -r.s * smooth(SH.roofA) * 2.55;
  SH.ramp = clamp(SH.ramp + Math.sign(RAMP.target - SH.ramp) * dt * .4, 0, 1);
  SH.rampPiv.rotation.x = lerp(-Math.PI / 2, .2475, smooth(SH.ramp));
  SH.holdLight.intensity = 1.25 + .6 * Math.max(SH.ramp, SH.roofA);   // never under 1.2: the boxes read even with the ramp shut
  // engines
  const th = S.cor ? 1.4 : S.clamped ? 0 : .25 + SH.thr;
  for (const e of SH.engines) { const s = 2 + th * 4.5; e.fl.scale.set(s, s, 1); e.fl.material.color.setRGB(.5 * th, .8 * th, 1.4 * th); e.nz.material.color.setRGB(.15 * th, .35 * th, .7 * th); if (e.ring) e.ring.material.color.setRGB(.4 + .8 * th, .7 + 1.2 * th, 1.2 + 1.6 * th); }
  SH.strobe.material.color.setRGB(1, 1, 1).multiplyScalar(!S.clamped && (t % 1.3) < .06 ? 6 : 0);
  for (const c of HUB_CLAMPS) c.position.y = lerp(c.position.y, S.clamped && S.where === 'hub' && !S.beam ? 0 : -.45, 1 - Math.exp(-dt * 4));
  for (const c of PADL.clamps) c.position.y = lerp(c.position.y, S.clamped && S.where === 'port' ? 0 : -.45, 1 - Math.exp(-dt * 4));
  if (S.landClear && !S.landed) for (const [i, l] of PADL.list.entries()) l.material.color.set(((t * 8 - i) % 16 + 16) % 16 < 3 ? 0x7fd8a0 : 0x2a3a2e).multiplyScalar(3);
  // the plant
  const k = PLANT.k;
  for (const tk of PLANT.tanks) tk.material.emissiveIntensity = k * 1.8 * (.85 + .15 * Math.sin(t * 2 + tk.id));
  PLANT.light.intensity = k * 3; PLANT.bubbles.material.opacity = k * .8;
  if (k > 0) { const p = PLANT.bubbles.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * (.6 + (i % 7) * .12); if (y > 10) y = 3; p.setY(i, y); } p.needsUpdate = true; }
  // scan sweep
  SCANG.sweep.material.opacity = S.scan === 1 ? .12 + .12 * Math.sin(t * 9) : 0;
  // corridor streaks
  const want = S.cor ? (S.cor.ph === 'spool' ? clamp(S.cor.t / 3.5, 0, 1) : S.cor.ph === 'travel' ? 1 : 0) : 0;
  STREAK.k = lerp(STREAK.k, want, 1 - Math.exp(-dt * 3));
  STREAK.m.visible = STREAK.k > .01;
  if (STREAK.m.visible) {
    STREAK.m.position.copy(camera.position); STREAK.m.quaternion.copy(SHIP.quaternion);
    STREAK.off += dt * (200 + 2400 * STREAK.k); const L = 6 + 140 * STREAK.k * STREAK.k;
    STREAK.base.forEach((b, i) => { const z = ((b[2] + STREAK.off) % 1600) - 800; STREAK.pos.set([b[0], b[1], z - L, b[0], b[1], z], i * 6); });   // nose is -z: streaks come from ahead and rush past
    STREAK.m.geometry.attributes.position.needsUpdate = true; STREAK.m.material.opacity = .55 * STREAK.k;
  }
  // the beam
  if (S.beam) {
    const em = S.beam.sp.em, d = SHIP.position.clone().add(V(0, 3, 3)).sub(em);
    BEAMFX.visible = true; BEAMFX.position.copy(em); BEAMFX.scale.set(1, 1, d.length()); BEAMFX.lookAt(SHIP.position.clone().add(V(0, 3, 3)));
    BEAMFX.material.opacity = .1 + .05 * Math.sin(t * 6);
  } else BEAMFX.visible = false;
  // tracers, the escape ring
  for (const tr of PIRATE.tracers) if (tr.m.visible) { tr.life -= dt; tr.m.position.addScaledVector(tr.v, dt); tr.m.lookAt(tr.m.position.clone().add(tr.v)); if (tr.life <= 0) tr.m.visible = false; }
  if (ESC.visible) { ESC.lookAt(SHIP.position); const s = 1 + .06 * Math.sin(t * 4); ESC.scale.set(s, s, s); }
  if (S.interdict && S.interdict.tele) for (const c of PIRATE.children) if (c.isSprite) c.material.color.setRGB(4 + 4 * Math.sin(t * 30), .4, .3);
}

// ================= the camera, sound levels, the loop =================
let DASH_T = 0;
function placeCamera(dt) {
  SHIP.updateMatrixWorld();
  if (P.mode === 'seat') {
    camera.position.copy(SHIP.localToWorld(SEAT_EYE.clone()));
    seatView(dt);   // free look, F with its cursor, zoom and focus, the way back to the nose (06d)
    camera.position.add(CK.lean.clone().add(V(Math.sin(P.look.yaw) * .07, 0, -Math.abs(Math.sin(P.look.yaw)) * .03)).applyQuaternion(SHIP.quaternion));
    camera.quaternion.copy(SHIP.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(P.look.pitch, P.look.yaw, 0, 'YXZ')));
    cmbHead(dt);
    if (SEATMOVE.t < 1) { SEATMOVE.t = Math.min(1, SEATMOVE.t + dt / .7); const k = smooth(SEATMOVE.t); camera.position.lerpVectors(SEATMOVE.from, camera.position, k); camera.quaternion.slerpQuaternions(SEATMOVE.q, camera.quaternion, k); }
  } else {
    if (P.mode === 'cart') remoteCam(dt);
    else {
      camera.position.set(P.pos.x, P.pos.y + EYE + Math.sin(P.bob * 2) * .025, P.pos.z);
      camera.quaternion.setFromEuler(new T.Euler(P.pitch, P.yaw, 0, 'YXZ'));
    }
  }
  if (SHAKE > 0) { const s = SHAKE * SHAKE * .05; camera.position.add(V((Math.random() - .5) * s, (Math.random() - .5) * s, (Math.random() - .5) * s)); SHAKE = Math.max(0, SHAKE - dt * 1.6); }
  sky.position.copy(camera.position); SKYB.position.copy(camera.position).multiplyScalar(-.15);
  camera.updateMatrixWorld();
}
// the cart's remote: the pilot unclips the pad from the handle and drives from the cart's own mast camera,
// high behind the load, so the containers never fill the view. Mouse swings the mast around the cart.
const RCAM = { pos: null, look: V(), yaw: 0, pitch: 0 };
function remoteCam(dt) {
  const pa = CART.path, s = clamp(CART.s, 0, pa.tot);
  let g = pa.seg[0]; for (const q of pa.seg) if (s >= q.s0 - 1e-6) g = q;
  const dir = g.b.clone().sub(g.a).setY(0).normalize(), c = cartAt(s);
  const back = dir.clone().negate().applyAxisAngle(V(0, 1, 0), RCAM.yaw);
  const inside = c.z < 13.6, hgt = (inside ? 3.9 : 4.6) + RCAM.pitch;
  const want = c.clone().addScaledVector(back, inside ? 3.0 : 3.8); want.y = c.y + hgt;
  if (inside) { want.y = Math.min(want.y, 7.2); want.x = clamp(want.x, -3.3, 3.3); want.z = Math.max(want.z, -1.5); }
  const look = c.clone().addScaledVector(dir, 3.2); look.y = c.y + .7;
  const w = PORT_AT.clone().add(want), l = PORT_AT.clone().add(look);
  if (!RCAM.pos) { RCAM.pos = w.clone(); RCAM.look.copy(l); }
  const k = 1 - Math.exp(-dt * 5); RCAM.pos.lerp(w, k); RCAM.look.lerp(l, k);
  camera.position.copy(RCAM.pos); camera.up.set(0, 1, 0); camera.lookAt(RCAM.look);
}
function sound(gm, cm, lm) {
  if (!A.ctx) return;
  const inside = S.where !== 'space' && (P.mode !== 'seat' || S.clamped);
  setLoop('hum', inside ? .07 : .015, S.where === 'port' ? 110 : 150);
  const fl = P.mode === 'seat' && !S.clamped;
  setLoop('eng', fl ? .03 + SH.thr * .14 : 0, 180 + SH.thr * 520);
  setLoop('engT', fl ? .015 + SH.thr * .035 : 0, 500, 38 + SH.thr * 30);
  setLoop('whoosh', STREAK.k * .22, 500 + STREAK.k * 1500);
  setLoop('motor', (gm || lm || cm > .1) && P.mode !== 'seat' ? .05 : gm ? .02 : 0, 500, gm ? 55 : lm ? 70 : 90);
  setLoop('water', S.where === 'port' && P.mode !== 'seat' ? PLANT.k * .05 : 0);
}
function tick(dt) {
  now += dt;
  for (let i = LATER.length - 1; i >= 0; i--) if (now >= LATER[i].at) { const f = LATER[i].f; LATER.splice(i, 1); f(); }
  S.where = SHIP.position.distanceTo(V(0, 9, 0)) < 700 ? 'hub' : SHIP.position.distanceTo(PORT_AT) < 900 ? 'port' : 'space';
  const gm = armTick(dt); gantrySet(); v2LiftTick(dt);
  if (SNAP) snapTick(dt);
  else if (S.beam) beamTick(dt);
  else if (S.interdict) { flyTick(dt); interdictTick(dt); }
  else if (S.cor) corTick(dt);
  else if (!S.clamped && P.mode === 'seat') flyTick(dt);
  dockTick(); scanTick();
  const cm = cartTick(dt), lm = liftTick(dt); afterTick();
  if (P.mode === 'walk') walk(dt);
  lifeTick(dt);
  placeCamera(dt);
  tbTick(dt);
  FOCUS = pickUnder();
  cockpitTick(dt);
  combatFrame(dt);
  wristTick(dt);   // the band on the left forearm, Tab in every mode (06n)
  trafficTick(dt); storyTick(dt); interiorTick(dt); perfWatch();
  fx(dt); hud(dt); faceTick(); sound(gm, cm, lm);
}
function resize() {
  if (TEST) return;
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
let last = 0;
function frame(ms) {
  if (window.__freeze) { requestAnimationFrame(frame); return; }   // the shooting stand drives the ticks and the frames itself
  const dt = Math.min(.05, Math.max(0, (ms - last) / 1000)); last = ms;
  if (started && !S.ended) tick(dt); else { placeCamera(dt); fx(dt); }
  perfFrame(dt);
  audioTick();
  drawFrame();
  pipRender();
  requestAnimationFrame(frame);
}

// a measurement for the shooting stand: the door sound 5 m to the left, rendered offline through the same panner
async function audioProbe(dx = -5) {
  const OC = window.OfflineAudioContext; if (!OC) return null;
  const c = new OC(2, 48000, 48000), o = new T.Object3D(); o.updateMatrixWorld();
  setListener(c, o);
  const p = mkPan(c, V(dx, 0, 0)); p.connect(c.destination);
  const nb = c.createBuffer(1, 24000, 48000), d = nb.getChannelData(0); let seed = 3; for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = seed / 2147483647 * 2 - 1; }
  const s = c.createBufferSource(); s.buffer = nb; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3800; s.connect(f); f.connect(p); s.start();
  const b = await c.startRendering(), rms = ch => { const x = b.getChannelData(ch); let a = 0; for (let i = 0; i < x.length; i++) a += x[i] * x[i]; return Math.sqrt(a / x.length); };
  const L = rms(0), R = rms(1); return { L, R, ratio: L / Math.max(1e-9, R) };
}
// ================= boot =================
v2Finish();   // only the v2 K-12's own parts show (02s5): the old hull is built and hidden until its code goes
collectPicks();
{
  const m = /risk=(first|always|never)/.exec(HASH); if (m) S.risk = m[1]; else { try { const r = sessionStorage.getItem('cargoRisk'); if (/^(first|always|never)$/.test(r || '')) S.risk = r; } catch (err) {} }
  const c = /cp=([\w-]+)/.exec(HASH), st = /start=([\w-]+)/.exec((TEST ? '' : location.search) + HASH);   // ?start=intercept: the debug start (06j)
  const cp = st && CPS.some(x => x[0] === st[1]) ? st[1] : c && CPS.some(x => x[0] === c[1]) ? c[1] : 'start';
  applyCheckpoint(cp);
  perfInit();
  if (!TEST) {
    for (const id of ['cp', 'cp0']) { const s = $(id); for (const [v, n] of CPS) { const o = document.createElement('option'); o.value = v; o.textContent = n; s.appendChild(o); } s.value = cp; s.addEventListener('change', () => goHash('cp=' + s.value + '&risk=' + S.risk + (/seal=\w+/.exec(HASH) ? '&' + /seal=\w+/.exec(HASH)[0] : ''))); }
    const rk = $('risk'); rk.value = S.risk; rk.addEventListener('change', () => { S.risk = rk.value; try { sessionStorage.setItem('cargoRisk', S.risk); } catch (err) {} });
    const begin = () => { started = true; $('start').hidden = true; $('keys').hidden = false; audioStart(); lockMouse(); };
    $('go').addEventListener('click', begin);
    $('go2').addEventListener('click', () => goHash('cp=seat&risk=' + S.risk + (/seal=\w+/.exec(HASH) ? '&' + /seal=\w+/.exec(HASH)[0] : '')));
    for (const id of ['again', 'endAgain']) $(id).addEventListener('click', () => goHash('risk=' + S.risk + (/seal=\w+/.exec(HASH) ? '&' + /seal=\w+/.exec(HASH)[0] : '')));
    addEventListener('resize', resize); resize();
    placeCamera(0); redrawAll();
    requestAnimationFrame(frame);
    if (/dev/.test(HASH)) window.__dev = { MAT: M, stand, audioProbe, swCurve, SW_MID, PORT, HOLO, INT, SUNSH, CONT, GLOW: typeof GLOW !== "undefined" ? GLOW : null, frameNow: () => { perfFrame(1 / 60); drawFrame(); pipRender(); }, POST, tbClick, tbToggle, click, PERF, perfFrame: () => perfFrame(1 / 60), pip: pipRender, TRAF, ESCORT, STORY, S, P, SHIP, SH, PAL, BACK, HOLD, RAMP, PORT_AT, TB, CK, CKV, K, PIP, TPACK, PORTAL, act, applyCheckpoint, tick, placeCamera, camera, scene, renderer, begin, seatFocus, seatWheel, seatMouse, pickUnder, wrist: WRIST_API, onKey, focus: () => FOCUS, sit: () => act('seat'), now: () => now };
  } else {
    started = true;
    window.__slice = { V2, DOCKOFF, AL_OFF, walkWorld: () => walkWorld(), floorAt, blockedAt, plainBox, TBG, SW_T, SW_MID, swCurve, PERF, perfWatch, CK, SEAT_EYE, SOL, camFeed, TRAF, ESCORT, STORY, BEATS, trafficTick, storyTick, storySync, escortTick, VIBE, TB, tbClick, tbToggle, tbTick, tbSpots, S, P, K, STICK, SHIP, SH, PAL, BACK, CONT, CART, ARM, wrist: WRIST_API, RLOG, SLOG, PORT_AT, BEACON_HUB, BEACON_PORT, DROP_PORT, DROP_HUB, HOLD,
      tick: (dt = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) tick(dt); }, act, button, onKey, click, cartClick, liftButton, corCheck, corLeg, QT, QMID_OUT, QMID_BACK, objective, applyCheckpoint, fwd, shipMass, calcReceipt,
      focus: () => FOCUS, now: () => now, picks: () => PICKS, camera, scene, PIRS, CMB, MODS, WEAR, FIRE, palNeed, LIFE };
  }
}
}
