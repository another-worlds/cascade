
// ================= screens and paper: everything the player reads lives on a surface in the world =================
function btn(c, tex, x, y, w, h, txt, id, on = true, hot = false) {
  c.fillStyle = on ? (hot ? '#f08a4b' : '#2a3646') : '#1a2029'; c.fillRect(x, y, w, h);
  c.strokeStyle = on ? (hot ? '#ffd9bf' : '#6DB3C0') : '#2e3a4a'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, w - 2, h - 2);
  c.fillStyle = on ? (hot ? '#1b1209' : '#F3F1EC') : '#5d6874'; c.font = '600 ' + Math.round(h * .42) + 'px ' + FT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, x + w / 2, y + h / 2 + 1); c.textAlign = 'left';
  if (tex) { const r = BTN.get(tex) || []; r.push({ x, y, w, h, id, on }); BTN.set(tex, r); }
}
function scrBase(c, w, h, title, col = '#6DB3C0') {
  c.fillStyle = '#0d131b'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) { c.fillStyle = 'rgba(255,255,255,.018)'; c.fillRect(0, y, w, 1); }
  c.fillStyle = col; c.fillRect(0, 0, w, 6);
  c.fillStyle = '#B7C2CA'; c.font = '600 ' + Math.round(h * .06) + 'px ' + FT; c.textBaseline = 'top'; c.textAlign = 'left'; c.fillText(title, w * .03, h * .04);
}
function txt(c, s, x, y, size, col = '#F3F1EC', wt = 500, font = FT) { c.fillStyle = col; c.font = wt + ' ' + size + 'px ' + font; c.textBaseline = 'top'; c.fillText(s, x, y); }
function drawHubBoard(c, w, h) {
  scrBase(c, w, h, 'СТ-400 · ГРУЗОВОЙ ТЕРМИНАЛ · ЗАКАЗЫ НА ВЫВОЗ');
  const cols = [34, 300, 560, 735, 850], y0 = 82;
  ['Куда', 'Груз', 'Объём', 'Ставка', 'Статус'].forEach((s, i) => txt(c, s, cols[i], y0, 22, '#7d8a96', 600));
  const rows = [
    ['Ковш · водоочистка', 'фильтры воды ФВ-9', '4×8 ЕГ · 24 т', fmt(RATE), S.manifest ? 'взят: К-12' : 'ДЕФИЦИТ', S.manifest ? '#7fd8a0' : '#f08a4b', true],
    ['Сарыч-6', 'сплав в чушках', '6×8 ЕГ · 38 т', '2 100', 'нужен борт больше', '#7d8a96'],
    ['Плато Б', 'медпрепараты', '1 К-1 · 0,4 т', '1 800', 'взят: «Ласка»', '#7d8a96'],
    ['Кольцо-3', 'запчасти рециклеров', '2×8 ЕГ · 9 т', '700', 'в очереди', '#7d8a96'],
  ];
  rows.forEach((r, i) => {
    const y = y0 + 42 + i * 52;
    if (r[6]) { c.fillStyle = 'rgba(240,138,75,.10)'; c.fillRect(20, y - 8, w - 40, 46); c.fillStyle = '#f08a4b'; c.fillRect(20, y - 8, 4, 46); }
    for (let k = 0; k < 4; k++) txt(c, r[k], cols[k], y, 27, r[6] ? '#F3F1EC' : '#9aa6b1', r[6] ? 600 : 500);
    txt(c, r[4], cols[4], y, 27, r[5], 700);
  });
  const by = 330; c.fillStyle = '#16202b'; c.fillRect(20, by, w - 40, h - by - 20);
  txt(c, 'Цены в Ковше: последнее, что привёз борт оттуда', 36, by + 14, 24, '#B7C2CA', 600);
  const back = S.hubPrice.filt !== 312;
  txt(c, 'Фильтры ФВ-9', 36, by + 58, 34, '#F3F1EC', 600);
  txt(c, S.hubPrice.filt + ' кр', 300, by + 52, 46, back ? '#7fd8a0' : '#f08a4b', 700);
  txt(c, 'данные: ' + S.hubPrice.src, 470, by + 66, 24, '#9aa6b1', 500);
  txt(c, 'Вода питьевая', 36, by + 118, 28, '#B7C2CA'); txt(c, back ? '12 кр/м³ · водоочистка работает' : '41 кр/м³ · водоочистка стоит', 300, by + 118, 28, back ? '#7fd8a0' : '#f08a4b', 600);
  txt(c, 'Порт далеко: новая цена придёт сюда только с бортом, который там был.', 36, by + 172, 22, '#7d8a96');
}
function drawKiosk(c, w, h) {
  const tex = SCR.kiosk && SCR.kiosk.userData.tex; BTN.set(tex, []);
  scrBase(c, w, h, 'ТЕРМИНАЛ ЗАКАЗОВ · ДОК 2');
  if (!S.manifest) {
    txt(c, 'Ковш, водоочистка ждёт фильтры', 24, 54, 30, '#F3F1EC', 600);
    txt(c, '4 контейнера по 8 ЕГ · ставка ' + fmt(RATE) + ' кр', 24, 92, 24, '#B7C2CA');
    btn(c, tex, 24, 150, w - 48, 90, 'Взять заказ: накладная на браслет', 'take', true, true);
    txt(c, 'Ставка платится при сдаче в порту, по приёмке', 24, 262, 20, '#7d8a96');
  } else {
    txt(c, 'Заказ 4471 · К-12', 24, 54, 30, '#7fd8a0', 600);
    txt(c, 'Накладная на браслете: Tab', 24, 96, 26, '#F3F1EC');
    txt(c, 'Дальше: пульт дока 2, за кормой корабля', 24, 140, 24, '#B7C2CA');
  }
}
// the dock console (Alex 17.12: «огромные буквы для пульта дока, вместо визуала много текста»): a picture, not a page. The
// four steps of the haul as icons along the top (done, now, later), the hold seen from above with its two slots and the
// containers in them (their colour is their seal as far as the crew knows), the crane's progress as a bar, one button.
// Words only as small captions (13-18 px of a 512 px canvas on a 1.2 m screen).
function conIcon(c, k, x, y, s, col) {
  c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2.2; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
  if (k === 'doc') { c.moveTo(5, 2); c.lineTo(15, 2); c.lineTo(20, 7); c.lineTo(20, 22); c.lineTo(5, 22); c.closePath(); c.moveTo(8, 11); c.lineTo(17, 11); c.moveTo(8, 15); c.lineTo(17, 15); c.moveTo(8, 19); c.lineTo(13, 19); }
  else if (k === 'crane') { c.moveTo(4, 22); c.lineTo(4, 4); c.lineTo(21, 4); c.moveTo(4, 9); c.lineTo(9, 4); c.moveTo(17, 4); c.lineTo(17, 12); c.rect(13, 12, 8, 6); }
  else if (k === 'sign') { c.moveTo(3, 21); c.quadraticCurveTo(7, 15, 10, 19); c.quadraticCurveTo(13, 23, 16, 17); c.moveTo(14, 12); c.lineTo(20, 3); c.lineTo(22, 5); c.lineTo(16, 14); c.closePath(); }
  else if (k === 'ship') { c.moveTo(12, 2); c.lineTo(17, 12); c.lineTo(21, 20); c.lineTo(12, 17); c.lineTo(3, 20); c.lineTo(7, 12); c.closePath(); }
  else if (k === 'band') { c.rect(4, 6, 16, 12); c.moveTo(8, 6); c.lineTo(8, 2); c.moveTo(16, 6); c.lineTo(16, 2); c.moveTo(8, 18); c.lineTo(8, 22); c.moveTo(16, 18); c.lineTo(16, 22); c.moveTo(8, 12); c.lineTo(11, 15); c.lineTo(16, 9); }
  c.stroke(); c.restore();
}
function drawConsole(c, w, h) {
  const tex = SCR.console && SCR.console.userData.tex; BTN.set(tex, []);
  const ok = '#7fd8a0', now_ = '#f0b22e', dim = '#3b4754', ink = '#e6eef2', mute = '#8b98a3', warn = '#f08a4b';
  c.fillStyle = '#0b1118'; c.fillRect(0, 0, w, h); c.fillStyle = S.loading === 3 ? ok : '#6DB3C0'; c.fillRect(0, 0, w, 4);
  txt(c, 'ДОК 2 · К-12', 14, 10, 15, mute, 600);
  if (S.trip === 'back') {   // the return: the crane takes the cartridges off; the hold drawn below shows what is left
    conIcon(c, 'crane', 18, 40, 36, S.docked ? now_ : dim); txt(c, S.docked ? 'выгрузка картриджей' : 'ждём К-12', 66, 50, 17, ink, 600);
  } else {
    // the steps: order, loading, acceptance, departure
    const st = [['doc', 'заказ', S.manifest === 2 ? 2 : 1], ['crane', 'погрузка', S.loading >= 2 ? 2 : S.loading === 1 ? 1 : S.manifest === 2 ? 1 : 0],
      ['sign', 'приёмка', S.accept ? 2 : S.loading === 2 ? 1 : 0], ['ship', 'вылет', S.clear ? 2 : S.accept ? 1 : 0]];
    st.forEach(([k, n, v], i) => { const x = 22 + i * 122, col = v === 2 ? ok : v === 1 ? now_ : dim;
      if (i) { c.fillStyle = v ? col : dim; c.fillRect(x - 70, 54, 58, 2); }
      conIcon(c, k, x, 36, 36, col); txt(c, n, x - 4, 78, 13, v ? col : mute, 600);
      if (v === 2) { c.strokeStyle = ok; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x + 30, 36); c.lineTo(x + 34, 41); c.lineTo(x + 42, 31); c.stroke(); } });
  }
  // the hold from above: the hull's sides, the ramp at the bottom, two slots; the containers by their seal
  const hx = 150, hy = 104, hw = 212, hh = 136;
  c.strokeStyle = '#5d6b78'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx, hy + hh); c.lineTo(hx, hy + 18); c.lineTo(hx + 20, hy); c.lineTo(hx + hw - 20, hy); c.lineTo(hx + hw, hy + 18); c.lineTo(hx + hw, hy + hh); c.stroke();
  c.fillStyle = SH.ramp > .5 ? '#c9a32a' : dim; c.fillRect(hx + 50, hy + hh, hw - 100, 8 + 14 * clamp(SH.ramp, 0, 1));   // the ramp, longer when down
  for (let i = 0; i < 2; i++) {
    const sx = hx + 18 + i * 96, sy = hy + 26; c.strokeStyle = '#63d3d8'; c.setLineDash([5, 4]); c.strokeRect(sx, sy, 80, 96); c.setLineDash([]);
    const p = PAL.concat(BACK).find(q => q.where === 'hold' && q.slot === i);
    if (p && p.cs) p.cs.forEach((x, j) => { const bad = x.broken && (S.sealSeen[x.id] || S.scan === 2); c.fillStyle = bad ? warn : x.cond < .95 ? now_ : '#2f7f86'; c.fillRect(sx + 8, sy + 8 + j * 44, 64, 36); txt(c, x.id, sx + 14, sy + 18 + j * 44, 14, '#0b1118', 700, FM); });
    else if (p) { c.fillStyle = '#56616b'; c.fillRect(sx + 8, sy + 8, 64, 80); }
  }
  // the crane's progress under the hold, and what to do now
  const n = PAL.filter(p => p.where === 'hold').length;
  if (S.trip !== 'back' && S.loading === 1) { c.fillStyle = dim; c.fillRect(hx, 262, hw, 8); c.fillStyle = now_; c.fillRect(hx, 262, hw * Math.min(1, (S.beamLoad ? n : ARM.done) / 2), 8); txt(c, (S.beamLoad ? 'луч' : 'кран') + ' · ' + n + '/2', hx, 274, 13, now_, 600); }
  if (S.trip !== 'back' && S.loading === 0) btn(c, tex, 380, 120, 118, 110, 'ПОГРУЗКА', 'load', S.manifest === 2, true);
  if (S.trip !== 'back' && S.loading === 0 && S.manifest !== 2) { conIcon(c, 'doc', 22, 150, 40, warn); txt(c, 'нет', 22, 196, 13, warn, 600); }
  if (S.trip !== 'back' && S.loading === 2) { conIcon(c, 'band', 400, 130, 44, now_); txt(c, 'подпись', 392, 182, 14, now_, 600); txt(c, 'Tab · Груз', 388, 200, 13, mute, 500); }
  if (S.accept) { txt(c, S.accept === 'clause' ? 'с оговоркой' : 'принято', 384, 150, 16, S.accept === 'clause' ? warn : ok, 700); }
  if (S.loading === 3 && !S.clear) { conIcon(c, 'ship', 400, 190, 32, now_); txt(c, 'R в кресле', 384, 228, 13, mute, 500); }
}
function drawPortTerm(c, w, h) {
  const tex = SCR.portTerm && SCR.portTerm.userData.tex; BTN.set(tex, []);
  scrBase(c, w, h, 'КОВШ · ПРИЁМКА ГРУЗА', '#f08a4b');
  if (S.backTaken) {
    if (S.backLoaded >= 2) { txt(c, 'Картриджи в трюме К-12', 24, 60, 30, '#7fd8a0', 600); txt(c, 'Можно лететь на СТ-400', 24, 104, 24, '#B7C2CA'); return; }
    txt(c, 'Обратный груз: картриджи → СТ-400', 24, 58, 28, '#F3F1EC', 600);
    txt(c, 'Лифт поднимет платформу, тележка отвезёт в трюм', 24, 100, 23, '#B7C2CA');
    txt(c, 'В трюме: ' + S.backLoaded + ' из 2', 24, 140, 26, '#f0b22e', 600); return;
  }
  if (!S.landed && S.unloaded === 0) { txt(c, 'Ожидаем К-12: фильтры ФВ-9', 24, 60, 28, '#F3F1EC', 600); txt(c, 'Площадка 3', 24, 100, 24, '#B7C2CA'); return; }
  if (S.unloaded < palNeed()) {
    txt(c, 'Фильтры: ' + S.unloaded + ' из ' + palNeed() + ' платформ на лифте', 24, 58, 30, '#F3F1EC', 600);
    txt(c, 'Тележка у лифта. Захват: клик по ручке', 24, 100, 23, '#B7C2CA');
    txt(c, 'Лифт везёт платформу на склад водоочистки', 24, 136, 22, '#7d8a96'); return;
  }
  if (!S.receipt) {
    txt(c, 'Фильтры приняты: 4×8 ЕГ', 24, 56, 30, '#7fd8a0', 600);
    btn(c, tex, 24, 120, w - 48, 90, 'Получить расчёт', 'pay', true, true); return;
  }
  txt(c, 'Расчёт выдан: +' + fmt(S.receipt.total) + ' кр', 24, 52, 28, '#7fd8a0', 600);
  txt(c, 'Обратный груз: отработанные картриджи', 24, 92, 23, '#F3F1EC');
  txt(c, '2 платформы → СТ-400 · 1 400 кр', 24, 122, 23, '#B7C2CA');
  btn(c, tex, 24, 176, w - 48, 82, S.backTaken ? 'Взят' : 'Взять обратный груз', 'back', !S.backTaken, !S.backTaken);
}
function drawPortBoard(c, w, h) {
  scrBase(c, w, h, 'КОВШ · ЦЕНЫ И НУЖДЫ ПОРТА', '#f08a4b');
  const k = PLANT.k, price = Math.round(lerp(312, 188, smooth(clamp((k - .2) / .8, 0, 1))));
  S.portPrice.filt = price;
  txt(c, 'Фильтры воды ФВ-9', 34, 80, 34, '#F3F1EC', 600);
  txt(c, price + ' кр', 34, 124, 96, k > .2 ? '#7fd8a0' : '#f08a4b', 700);
  if (k > .2) txt(c, '▼ ' + (312 - price), 330, 160, 40, '#7fd8a0', 700);
  txt(c, k > .5 ? 'дефицит закрыт: борт К-12' : 'ДЕФИЦИТ · 4 дня без поставки', 34, 236, 28, k > .5 ? '#7fd8a0' : '#f08a4b', 600);
  c.fillStyle = '#1b2430'; c.fillRect(34, 280, w - 68, 18); c.fillStyle = k > .5 ? '#7fd8a0' : '#f08a4b'; c.fillRect(34, 280, (w - 68) * lerp(.12, 1, smooth(k)), 18);
  txt(c, 'запас фильтров на складе', 34, 304, 20, '#7d8a96');
  txt(c, 'Водоочистка', 34, 350, 30, '#B7C2CA', 600); txt(c, k > .3 ? 'работает' : 'стоит', 260, 350, 30, k > .3 ? '#7fd8a0' : '#e2574c', 700);
  txt(c, 'Вода питьевая', 34, 396, 30, '#B7C2CA', 600); txt(c, (k > .3 ? Math.round(lerp(41, 12, smooth(clamp((k - .3) / .7, 0, 1)))) : 41) + ' кр/м³', 260, 396, 30, '#F3F1EC', 700);
  txt(c, 'Нужно порту дальше: картриджи вывезти на СТ-400 · сплав · лёд', 34, 470, 22, '#7d8a96');
}
function drawDash(c, w, h) {
  c.fillStyle = '#05080c'; c.fillRect(0, 0, w, h);
  const p = (x, title) => { c.fillStyle = '#0d131b'; c.fillRect(x, 6, 330, h - 12); c.fillStyle = '#6DB3C0'; c.fillRect(x, 6, 330, 3); txt(c, title, x + 10, 14, 18, '#7d8a96', 600); };
  p(8, 'ПОЛЁТ'); p(347, 'КУРС'); p(686, 'ГРУЗ');
  const sp = SH.vel.length(), m = shipMass();
  txt(c, (S.cor && S.cor.travel ? '—' : sp.toFixed(sp < 10 ? 1 : 0)) + ' м/с', 18, 40, 44, '#F3F1EC', 700, FM);
  txt(c, 'масса ' + m.toFixed(1) + ' т', 18, 96, 22, m > 50 ? '#f0b22e' : '#B7C2CA', 500, FM);
  txt(c, 'разгон ' + (THRUST / m).toFixed(1) + ' м/с²', 18, 124, 22, '#B7C2CA', 500, FM);
  const t = navTarget();
  txt(c, t ? t.name : '—', 357, 40, 26, '#F3F1EC', 600);
  if (t) { const d = t.at.distanceTo(SHIP.position); txt(c, t.far ? qtFmt(t.far) : d > 2000 ? (d / 1000).toFixed(1) + ' км' : Math.round(d) + ' м', 357, 74, 38, '#f0b22e', 700, FM); }
  const cs = corridorState();
  txt(c, cs.text, 357, 126, 22, cs.col, 600);
  const cargo = PAL.filter(p2 => p2.where === 'hold').concat(BACK.filter(b => b.where === 'hold'));
  if (!cargo.length) txt(c, 'трюм пуст', 696, 44, 26, '#7d8a96');
  let i = 0;
  for (const p2 of PAL) if (p2.where === 'hold') for (const x of p2.cs) {
    const X = 696 + (i % 2) * 160, Y = 40 + Math.floor(i / 2) * 64; i++;
    c.fillStyle = x.cond > .95 ? '#1f3a2c' : x.cond > .6 ? '#3e3416' : '#4a1d18'; c.fillRect(X, Y, 150, 56);
    txt(c, x.id, X + 8, Y + 6, 22, '#F3F1EC', 700); txt(c, Math.round(x.cond * 100) + '%' + (x.broken ? ' · пломба!' : ''), X + 8, Y + 32, 17, x.broken ? '#f08a4b' : '#B7C2CA', 500, FM);
  }
  for (const b of BACK) if (b.where === 'hold') { const X = 696 + (i % 2) * 160, Y = 40 + Math.floor(i / 2) * 64; i++; c.fillStyle = '#1f2a33'; c.fillRect(X, Y, 150, 56); txt(c, 'картриджи', X + 8, Y + 14, 22, '#B7C2CA', 600); }
}
function mmss(s) { return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }
function calcReceipt() {
  const lines = [['Ставка за 4 контейнера по 8 ЕГ', RATE]];
  const time = (S.tDone || now) - (S.tAccept || 0);
  if (time <= NORM) lines.push(['Надбавка: в норму срока', 400]); else lines.push(['Без надбавки: позже нормы', 0]);
  for (const h of S.hits) lines.push(['Повреждение ' + h + ' при перехвате', -350]);
  // a pallet left to pirates (06j): its two containers are not paid for
  for (const p of PAL) if (['dropped', 'pirates', 'taken'].includes(p.where)) lines.push([(p.where === 'taken' ? 'Забрали пираты: ' : 'Сброшено пиратам: ') + p.cs.map(c => c.id).join(', '), -RATE / 2]);
  for (const h of S.hard) lines.push(['Удар ' + h, -300]);
  const br = CONT.find(x => x.broken && !contGone(x));
  if (br && S.accept === 'clean') lines.push(['Пломба ' + br.id + ' нарушена, в накладной чисто', -600]);
  if (br && S.accept === 'clause') lines.push(['Пломба ' + br.id + ': оговорка при погрузке', 0]);
  return { lines, total: lines.reduce((a, l) => a + l[1], 0), time };
}

// hub: the board on the left wall, the kiosk under it, the dock console behind the ship
SCR.hubBoard = screen(HUB, 10.2, 5.7, 1024, 572, (c, w, h) => drawHubBoard(c, w, h), V(-17.95, 7.6, 11), Math.PI / 2);
{
  const k = new T.Group(); k.position.set(-15.9, 0, 12); HUB.add(k);
  box(.8, 1.1, 1.2, M.dark, 0, .55, 0, k); const kh = box(.5, .74, 1.1, M.dark, .1, 1.42, 0, k); kh.rotation.z = -.3;
  SCR.kiosk = screen(k, .96, .6, 512, 320, (c, w, h) => drawKiosk(c, w, h), V(.37, 1.5, 0), Math.PI / 2, -.3);
  SCR.kiosk.userData.pick = 'kiosk';
  box(.5, .03, .26, M.black, .42, 1.02, 0, k);
  const d = new T.Group(); d.position.set(-5.6, 0, 12.6); HUB.add(d);
  box(1.4, 1.0, .7, M.dark, 0, .5, 0, d); const dh = box(1.3, .8, .4, M.dark, 0, 1.3, -.05, d); dh.rotation.x = -.5;
  SCR.console = screen(d, 1.2, .72, 512, 308, (c, w, h) => drawConsole(c, w, h), V(0, 1.38, .17), 0, -.5);
  SCR.console.userData.pick = 'console';
  lamp(d, 0, 1.9, -.2, 0x6db3c0, .5, 2);
}
// the documents (the e-manifest, the settlement) live on the wristband (06n)
function paperRedraw() { wristRedraw(); }
function redrawAll() { for (const k of ['hubBoard', 'kiosk', 'console', 'portTerm', 'portBoard']) SCR[k].userData.tex.redraw(); wristRedraw(); }
