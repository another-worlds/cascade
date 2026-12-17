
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
    txt(c, S.manifest === 1 ? 'Приложи браслет к площадке под экраном' : 'Накладная на браслете (N — открыть)', 24, 96, 26, '#F3F1EC');
    txt(c, 'Дальше: пульт дока 2, за кормой корабля', 24, 140, 24, '#B7C2CA');
  }
}
function drawConsole(c, w, h) {
  const tex = SCR.console && SCR.console.userData.tex; BTN.set(tex, []);
  scrBase(c, w, h, 'ПУЛЬТ ДОКА 2 · БОРТ К-12', S.loading === 3 ? '#7fd8a0' : '#6DB3C0');
  if (S.trip === 'back') {
    txt(c, S.docked ? 'Обратный груз принят: картриджи' : 'Док ждёт К-12 с обратным грузом', 24, 60, 30, '#F3F1EC', 600);
    txt(c, S.docked ? 'Манипулятор выгружает трюм на площадку' : '', 24, 104, 24, '#B7C2CA'); return;
  }
  if (S.loading === 0) {
    txt(c, S.manifest === 2 ? 'Э-накладная 4471: 4×8 ЕГ → Ковш' : 'Нет накладной', 24, 58, 30, '#F3F1EC', 600);
    txt(c, S.manifest === 2 ? 'Манипулятор возьмёт платформы со стеллажа' : 'Возьми заказ в терминале у стены', 24, 100, 24, '#B7C2CA');
    btn(c, tex, 24, 160, w - 48, 86, 'Погрузить через верхний люк', 'load', S.manifest === 2, true);
  } else if (S.loading === 1 && S.beamLoad) {
    txt(c, 'Грузишь своим лучом', 24, 58, 30, '#f0b22e', 600);
    txt(c, 'В трюме ' + PAL.filter(p => p.where === 'hold').length + ' из 2 · манипулятор стоит', 24, 100, 26, '#B7C2CA');
    txt(c, 'Платформу ставь в ряд до щелчка замков', 24, 140, 22, '#7d8a96');
  } else if (S.loading === 1) {
    txt(c, 'Манипулятор работает', 24, 58, 30, '#f0b22e', 600);
    txt(c, 'Платформа ' + Math.min(2, ARM.done + 1) + ' из 2 · люк открыт', 24, 100, 26, '#B7C2CA');
    txt(c, 'Пломбы видно на дверях контейнеров', 24, 140, 22, '#7d8a96');
  } else if (S.loading === 2) {
    txt(c, 'Груз в трюме. Приёмка: цифровая подпись К-12', 24, 52, 28, '#F3F1EC', 600);
    const bad = CONT.filter(x => x.broken && S.sealSeen[x.id]);
    const seen = Object.keys(S.sealSeen).length;
    txt(c, 'Пломбы осмотрены: ' + seen + ' из 4' + (bad.length ? ' · нарушена: ' + bad.map(x => x.id).join(', ') : ''), 24, 90, 22, bad.length ? '#f08a4b' : '#B7C2CA');
    btn(c, tex, 24, 140, (w - 60) / 2, 84, 'Принять без замечаний', 'clean', true, !bad.length);
    btn(c, tex, 36 + (w - 60) / 2, 140, (w - 60) / 2, 84, bad.length ? 'Принять с оговоркой' : 'Оговорок нет', 'clause', !!bad.length, !!bad.length);
    txt(c, 'Подпись переносит ответственность за груз на борт', 24, 246, 20, '#7d8a96');
  } else {
    txt(c, S.accept === 'clause' ? 'Принято с оговоркой' : 'Принято без замечаний', 24, 58, 30, '#7fd8a0', 600);
    txt(c, S.accept === 'clause' ? 'В накладной: пломба ' + CONT.find(x => x.broken).id + ' нарушена до погрузки' : 'Пломбы считаются целыми', 24, 100, 24, '#B7C2CA');
    txt(c, 'Выход по запросу пилота: R в кресле', 24, 140, 24, '#B7C2CA');
  }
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
  if (t) { const d = t.at.distanceTo(SHIP.position); txt(c, d > 2000 ? (d / 1000).toFixed(1) + ' км' : Math.round(d) + ' м', 357, 74, 38, '#f0b22e', 700, FM); }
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
// paper: the manifest and the receipt
function drawPaper(c, w, h, kind) {
  { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(8,34,42,.96)'); g.addColorStop(1, 'rgba(4,18,24,.96)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(99,211,216,.7)'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12); }
  const r = rng(kind === 'receipt' ? 3 : 7); for (let y = 0; y < h; y += 4) { c.fillStyle = 'rgba(99,211,216,.035)'; c.fillRect(0, y, w, 1); } r();
  const t = (s, x, y, sz, col = '#e6f6f7', wt = 500, f = FM) => txt(c, s, x, y, sz, col, wt, f);
  if (kind === 'manifest') {
    t('Э-НАКЛАДНАЯ № 4471', 30, 26, 34, '#63d3d8', 700, FT);
    t('Отправитель: склад СТ-400, док 2', 30, 76, 19); t('Получатель: Ковш, водоочистка', 30, 102, 19); t('Перевозчик: борт К-12', 30, 128, 19);
    t('Груз: фильтры воды ФВ-9, 4 конт. по 8 ЕГ', 30, 166, 19, '#e6f6f7', 600);
    let y = 204; t('Конт.   Э-пломба     Масса', 30, y, 17, '#6fa3ab'); y += 28;
    for (const x of CONT) { t(x.id + '    ' + x.seal + '   6 100 кг', 30, y, 19); y += 28; }
    y += 10; t('Ставка: ' + fmt(RATE) + ' кр · норма срока: 15 мин', 30, y, 18); y += 28;
    t('Риск в пути: на перевозчике', 30, y, 18); y += 40;
    c.strokeStyle = '#6fa3ab'; c.lineWidth = 1; c.beginPath(); c.moveTo(30, y); c.lineTo(w - 30, y); c.stroke(); y += 14;
    if (S.accept) {
      t('Принято бортом К-12:', 30, y, 19, '#e6f6f7', 600); y += 28;
      t(S.accept === 'clause' ? 'С ОГОВОРКОЙ: пломба ' + CONT.find(x => x.broken).id : 'без замечаний', 30, y, 22, S.accept === 'clause' ? '#f08a4b' : '#e6f6f7', 700);
      t('цифровая подпись К-12 · ключ 4F2A-91C7 · ' + mmss(S.tAccept || 0), 30, y + 34, 15, '#63d3d8', 500);
    } else t('Приёмка: ещё не подписана', 30, y, 19, '#6fa3ab');
  } else {
    const R = S.receipt || calcReceipt();
    t('КОВШ · РАСЧЁТ ПО Э-НАКЛАДНОЙ 4471', 30, 26, 26, '#63d3d8', 700, FT);
    t('Борт К-12 · фильтры ФВ-9 · 4 конт. по 8 ЕГ', 30, 70, 19);
    let y = 116;
    for (const l of R.lines) { t(l[0], 30, y, 18, l[1] < 0 ? '#f08a4b' : '#e6f6f7'); const s = (l[1] > 0 ? '+' : l[1] < 0 ? '−' : '') + fmt(Math.abs(l[1])); c.textAlign = 'right'; t(s, w - 30, y, 20, l[1] < 0 ? '#f08a4b' : '#e6f6f7', 600); c.textAlign = 'left'; y += 34; }
    c.strokeStyle = '#e6f6f7'; c.lineWidth = 2; c.beginPath(); c.moveTo(30, y); c.lineTo(w - 30, y); c.stroke(); y += 14;
    t('ИТОГО', 30, y, 26, '#e6f6f7', 700, FT); c.textAlign = 'right'; t(fmt(R.total) + ' кр', w - 30, y, 28, '#e6f6f7', 700); c.textAlign = 'left'; y += 52;
    t('Время рейса: ' + mmss(R.time) + ' (норма 15:00)', 30, y, 18, '#6fa3ab'); y += 28;
    t('Остаток на счёте К-12: ' + fmt(S.wallet) + ' кр', 30, y, 18, '#6fa3ab');
  }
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
// the documents live on the wrist: a holo pad on the terminal hands them over, the bracelet shows a small projection,
// N opens it big in front of the eyes. There is no paper anywhere: names stay PAPER.* in the code for the old flow.
const PAPER = { kind: 'manifest', read: false };
PAPER.tex = canvasTex(512, 720, (c, w, h) => drawPaper(c, w, h, PAPER.kind));
const holoMat = (map, o = .9) => new T.MeshBasicMaterial({ map, transparent: true, opacity: o, depthWrite: false, toneMapped: false, side: T.DoubleSide });
PAPER.padTex = canvasTex(256, 256, (c, w, h) => {
  c.clearRect(0, 0, w, h); c.strokeStyle = '#63d3d8'; c.lineWidth = 6;
  c.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI * 2; c.lineTo(w / 2 + Math.cos(a) * 100, h / 2 + Math.sin(a) * 100); } c.stroke();
  c.fillStyle = 'rgba(99,211,216,.18)'; c.fill(); c.fillStyle = '#e6f6f7'; c.font = '700 30px ' + FT; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(PAPER.kind === 'receipt' ? 'РАСЧЁТ' : '№ 4471', w / 2, h / 2 - 16); c.font = '500 20px ' + FM; c.fillText('браслет сюда', w / 2, h / 2 + 22);
});
PAPER.slot = new T.Group(); PAPER.slot.visible = false;
{ const pad = new T.Mesh(new T.PlaneGeometry(.26, .26), holoMat(PAPER.padTex, .95)); pad.rotation.x = -Math.PI / 2; pad.position.y = .012; PAPER.slot.add(pad); PAPER.pad = pad;
  const holo = new T.Mesh(new T.PlaneGeometry(.2, .28), holoMat(PAPER.tex, .55)); holo.position.set(0, .2, 0); PAPER.slot.add(holo); PAPER.slotHolo = holo;
  const hit = new T.Mesh(new T.BoxGeometry(.3, .4, .3), new T.MeshBasicMaterial({ visible: false })); hit.position.y = .15; hit.userData.pick = 'paper'; PAPER.slot.add(hit); }
const PAPER_HUB = V(-15.42, 1.06, 12), PAPER_PORT = V(19.2 + PW, 1.03, 13);
HUB.add(PAPER.slot); PAPER.slot.position.copy(PAPER_HUB);
// the bracelet on the left wrist, bottom left of the view, with a small projection above it
PAPER.hand = new T.Group(); PAPER.hand.position.set(.27, -.26, -.5); PAPER.hand.visible = false; camera.add(PAPER.hand);
{ const arm = new T.Group(); arm.rotation.set(-.9, .5, .2); PAPER.hand.add(arm);
  const sleeve = new T.Mesh(new T.CylinderGeometry(.04, .05, .32, 16), new T.MeshStandardMaterial({ color: 0x2c4a55, roughness: .9 })); sleeve.position.set(0, -.2, 0); arm.add(sleeve);
  const cuff = new T.Mesh(new T.CylinderGeometry(.047, .047, .05, 20, 1, true), new T.MeshStandardMaterial({ color: 0x23282f, metalness: .8, roughness: .3, side: T.DoubleSide })); cuff.position.y = -.05; arm.add(cuff);
  const led = new T.Mesh(new T.CylinderGeometry(.048, .048, .006, 20, 1, true), new T.MeshBasicMaterial({ color: 0x63d3d8, side: T.DoubleSide })); led.position.y = -.027; arm.add(led);
  const proj = new T.Mesh(new T.PlaneGeometry(.15, .21), holoMat(PAPER.tex, .82)); proj.position.set(-.03, .07, .02); proj.rotation.set(.5, -.2, 0); PAPER.hand.add(proj); }
PAPER.big = new T.Mesh(new T.PlaneGeometry(.36, .51), holoMat(PAPER.tex, .94));
PAPER.big.position.set(0, -.02, -.5); PAPER.big.visible = false; camera.add(PAPER.big);
function paperRedraw() { PAPER.tex.redraw(); PAPER.padTex.redraw(); }
function redrawAll() { for (const k of ['hubBoard', 'kiosk', 'console', 'portTerm', 'portBoard']) SCR[k].userData.tex.redraw(); paperRedraw(); }
