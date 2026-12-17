
// ================= the wristband on the left forearm, Tab in every mode (mobiGlas in Star Citizen) =================
// One device for the whole game: walking, in the pilot's seat and in the fight on foot. Tab raises the left forearm into
// view (06k builds it in the viewmodel scene) and the device projects a holo panel above it; Tab again, or Esc, lowers it.
// While it is up the mouse moves a cursor over the panel instead of turning the view, the left button presses what is
// under the cursor and the wheel steps through the tabs. The tabs: the contract, the cargo (the e-manifest with the seals
// and the signature of acceptance, which used to be a paper on N), the route, the ship, the fight. The small text is for
// Full HD (rule 6): 13-20 px of a 640 x 400 layout drawn about 1.1 times on a 1920 x 1080 screen.
// Decided by the agent after Star Citizen's mobiGlas, Alex has not seen it (DECISIONS.md, «Браслет»).

const WR_TABS = [['contract', 'КОНТРАКТ'], ['cargo', 'ГРУЗ'], ['route', 'МАРШРУТ'], ['ship', 'КОРАБЛЬ'], ['fight', 'БОЙ']];
const WR = { tab: 'route', u: .5, v: .55, hot: null, regions: [], t: 0, ctx: '', W: 640, H: 400, dirty: false };
const WR_COL = { bg: 'rgba(3,13,19,0.95)', line: 'rgba(95,224,255,0.35)', cyan: '#5fe0ff', text: '#d7ecf5', dim: '#7fa3b0', faint: '#5d7d89', green: '#7fd8a0', amber: '#e8c46a', red: '#ff6a5a', orange: '#f08a4b' };

// the holo panel: in the viewmodel scene, left of centre, above the raised forearm; the device's own screen shows the same picture
(function wrBuild() {
  const tex = canvasTex(1280, 800, (c, w, h) => wristDraw(c, w, h));
  const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, fog: false });
  const holo = new T.Mesh(new T.PlaneGeometry(.30, .1875), mat); holo.position.set(-.045, .012, -.42); holo.rotation.set(-.04, .1, 0); holo.renderOrder = 10;
  holo.visible = false; FVM.core.add(holo);
  // the cursor: a small ring and a dot on the panel
  const cm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .95, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
  const cur = new T.Group(); cur.renderOrder = 11; holo.add(cur);
  const ring = new T.Mesh(new T.RingGeometry(.0022, .0032, 20), cm); ring.renderOrder = 11; cur.add(ring);
  const dot = new T.Mesh(new T.CircleGeometry(.0009, 10), cm); dot.renderOrder = 11; cur.add(dot);
  // the device's screen on the forearm shows the same canvas
  if (FVM.wrist && FVM.wrist.screen) { FVM.wrist.screen.material.map = tex; FVM.wrist.screen.material.needsUpdate = true; }
  Object.assign(WR, { tex, holo, cur });
  holo.traverse(o => { o.frustumCulled = false; });
})();

function wristUp() { return FOOT.wristOn; }
function wristRedraw() { if (WR.tex) WR.tex.redraw(); }
// which tab to open: the one the moment asks for when the moment changed since the last time, else the last one used
function wrAutoTab() {
  const ctx = S.loading === 2 && !S.accept ? 'cargo' : FOOT.on ? 'fight' : S.interdict ? 'ship' : S.receipt && !S.receiptSeen ? 'contract' : !S.manifest ? 'contract' : '';
  if (ctx && ctx !== WR.ctx) { WR.ctx = ctx; return ctx; }
  return WR.tab;
}
function wristToggle(on) {
  if (on === undefined) on = !FOOT.wristOn;
  if (on === FOOT.wristOn) return;
  if (on && P.mode === 'cart') { say('Пульт тележки в руках. F: вернуть пульт'); play('deny'); return; }
  if (on && S.ended) return;
  FOOT.wristOn = on; footSfx('wrist');
  if (on) { WR.tab = wrAutoTab(); WR.u = .5; WR.v = .55; if (WR.tab === 'contract' && S.receipt) S.receiptSeen = true; }
  else { WR.hot = null; FOOT.fire = false; }
  wristRedraw();
}
function wristTab(id) { if (!WR_TABS.some(t => t[0] === id)) return; if (WR.tab !== id) play('click'); WR.tab = id; if (id === 'contract' && S.receipt) S.receiptSeen = true; wristRedraw(); }
// the mouse while the band is up: the cursor, not the head (true: the move is taken)
function wristMouse(mx, my) {
  if (!FOOT.wristOn) return false;
  WR.u = clamp(WR.u + mx / 760, 0, 1); WR.v = clamp(WR.v + my / 475, 0, 1);
  const h = wrHit(); if (h !== WR.hot) { WR.hot = h; WR.dirty = true; }
  return true;
}
function wrHit() { const x = WR.u * WR.W, y = WR.v * WR.H; for (const r of WR.regions) if (r.on && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.id; return null; }
function wristClick() {
  if (!FOOT.wristOn) return false;
  const id = wrHit(); if (id) wristPress(id);
  return true;   // a click never goes past the raised band (no shot, no press in the world)
}
function wristWheel(dy) {
  if (!FOOT.wristOn) return false;
  const i = WR_TABS.findIndex(t => t[0] === WR.tab), n = WR_TABS.length;
  wristTab(WR_TABS[(i + (dy > 0 ? 1 : -1) + n) % n][0]);
  return true;
}
function wristPress(id) {
  if (id.startsWith('tab:')) return wristTab(id.slice(4));
  if (id === 'sign:clean' || id === 'sign:clause') { button(id.slice(5)); wristRedraw(); return; }
  if (id === 'close') return wristToggle(false);
}

// ---------- the tick: the arm up or down in any mode, the panel fades in once the arm is up ----------
function wristTick(dt) {
  if (FOOT.wristOn && (P.mode === 'cart' || S.ended)) wristToggle(false);
  FOOT.wrist = clamp(FOOT.wrist + (FOOT.wristOn ? 1 : -1) * dt / .2, 0, 1);
  const W = FVM.wrist, wk = 1 - Math.exp(-dt * 12);
  W.g.visible = FOOT.wrist > .01;
  W.g.position.y = lerp(W.g.position.y, FOOT.wristOn ? -.085 + Math.sin(now * 1.3) * .003 : -.42, wk);
  W.g.position.x = lerp(W.g.position.x, FOOT.wristOn ? -.13 : -.1, wk);
  W.g.rotation.x = lerp(W.g.rotation.x, FOOT.wristOn ? 1.2 : .95, wk);
  W.led.material.emissiveIntensity = 1 + Math.sin(now * 6);
  const k = smooth(clamp((FOOT.wrist - .45) / .55, 0, 1));
  WR.holo.visible = k > .01; WR.holo.material.opacity = k;
  WR.holo.scale.set(.92 + .08 * k, .6 + .4 * k, 1);
  if (!TEST && VIS.c) { const o = FOOT.wristOn ? '0' : ''; if (VIS.c.style.opacity !== o) VIS.c.style.opacity = o; const cr = $('cross'), cv = FOOT.wristOn ? 'hidden' : ''; if (cr && cr.style.visibility !== cv) cr.style.visibility = cv; }   // the helmet's visor (06j) is a layer over the frame: it goes while the panel is up
  WR.cur.position.set((WR.u - .5) * .30, (.5 - WR.v) * .1875, .001); WR.cur.visible = FOOT.wristOn;
  if (FOOT.wristOn && ((WR.t -= dt) <= 0 || WR.dirty)) { WR.t = .25; WR.dirty = false; wristRedraw(); }
}

// ---------- drawing: a 640 x 400 layout on a 1280 x 800 canvas ----------
function wrTxt(c, s, x, y, size, col, wt, font, align) { c.fillStyle = col || WR_COL.text; c.font = (wt || 500) + ' ' + size + 'px ' + (font || FT); c.textBaseline = 'top'; c.textAlign = align || 'left'; c.fillText(s, x, y); c.textAlign = 'left'; }
function wrWrap(c, s, x, y, w, size, col, wt, lh) {
  c.font = (wt || 500) + ' ' + size + 'px ' + FT; const words = String(s).split(' '); let line = '', n = 0;
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (line && (c.measureText(t).width || t.length * size * .5) > w) { wrTxt(c, line, x, y + n * (lh || size * 1.3), size, col, wt); n++; line = wd; } else line = t; }
  if (line) { wrTxt(c, line, x, y + n * (lh || size * 1.3), size, col, wt); n++; }
  return n * (lh || size * 1.3);
}
function wrBar(c, x, y, w, h, k, col) { c.fillStyle = 'rgba(95,224,255,0.1)'; c.fillRect(x, y, w, h); c.fillStyle = col; c.fillRect(x, y, w * clamp(k, 0, 1), h); }
function wrBtn(c, x, y, w, h, label, id, on, hotCol) {
  const hot = WR.hot === id && on;
  c.fillStyle = !on ? 'rgba(40,52,60,0.5)' : hot ? (hotCol || WR_COL.orange) : 'rgba(95,224,255,0.12)'; c.fillRect(x, y, w, h);
  c.strokeStyle = !on ? 'rgba(79,107,118,0.6)' : hot ? '#ffe0c8' : (hotCol || WR_COL.cyan); c.lineWidth = 1.5; c.strokeRect(x + .75, y + .75, w - 1.5, h - 1.5);
  wrTxt(c, label, x + w / 2, y + h / 2 - 8, 15, !on ? WR_COL.faint : hot ? '#10161a' : WR_COL.text, 600, FT, 'center');
  WR.regions.push({ x, y, w, h, id, on });
}
function wristDraw(c, w, h) {
  WR.regions = [];
  c.setTransform(w / WR.W, 0, 0, h / WR.H, 0, 0);
  c.clearRect(0, 0, WR.W, WR.H);
  c.fillStyle = WR_COL.bg; c.fillRect(0, 0, WR.W, WR.H);
  for (let y = 0; y < WR.H; y += 3) { c.fillStyle = 'rgba(95,224,255,0.025)'; c.fillRect(0, y, WR.W, 1); }
  c.strokeStyle = WR_COL.line; c.lineWidth = 2; c.strokeRect(1, 1, WR.W - 2, WR.H - 2);
  // the tab strip
  const tw = WR.W / WR_TABS.length;
  WR_TABS.forEach(([id, name], i) => {
    const x = i * tw, act = WR.tab === id, hot = WR.hot === 'tab:' + id;
    c.fillStyle = act ? 'rgba(95,224,255,0.2)' : hot ? 'rgba(95,224,255,0.1)' : 'rgba(0,0,0,0)'; c.fillRect(x + 2, 2, tw - 4, 34);
    if (act) { c.fillStyle = WR_COL.cyan; c.fillRect(x + 2, 33, tw - 4, 3); }
    wrTxt(c, name, x + tw / 2, 11, 15, act ? '#ffffff' : hot ? WR_COL.text : WR_COL.dim, act ? 700 : 600, FT, 'center');
    WR.regions.push({ x, y: 0, w: tw, h: 38, id: 'tab:' + id, on: true });
  });
  c.fillStyle = WR_COL.line; c.fillRect(0, 38, WR.W, 1);
  // the page
  c.save(); c.beginPath(); c.rect(0, 40, WR.W, 336); c.clip();
  try { ({ contract: wrContract, cargo: wrCargo, route: wrRoute, ship: wrShip, fight: wrFight })[WR.tab](c); } catch (e) { wrTxt(c, '—', 20, 60, 15, WR_COL.dim); }
  c.restore();
  // the foot line: the clock and the keys
  c.fillStyle = WR_COL.line; c.fillRect(0, 376, WR.W, 1);
  wrTxt(c, 'К-12 · счёт ' + fmt(S.wallet) + ' кр', 14, 382, 13, WR_COL.faint, 500, FM);
  wrTxt(c, 'колесо: вкладки · ЛКМ: нажать · Tab: опустить', WR.W - 14, 382, 13, WR_COL.faint, 500, FT, 'right');
  c.setTransform(1, 0, 0, 1, 0, 0);
}
function wrRows(c, rows, x, y, kw, size, gap) {
  for (const r of rows) { wrTxt(c, r[0], x, y, size - 1, WR_COL.dim); wrTxt(c, r[1], x + kw, y, size, r[2] || WR_COL.text, 600); y += gap; }
  return y;
}
// the contract: the order, the pay, the time; the port's settlement once paid
function wrContract(c) {
  if (!S.manifest) {
    wrTxt(c, 'Активного контракта нет', 20, 56, 20, WR_COL.text, 600);
    wrWrap(c, 'Заказы на вывоз висят на доске грузового терминала СТ-400. Контракт берут на терминале под доской, у стены дока 2: накладная сразу придёт сюда.', 20, 92, 360, 15, WR_COL.dim);
    wrTxt(c, 'ВАЖНЫЙ ЗАКАЗ', 410, 56, 13, WR_COL.orange, 700); wrTxt(c, 'Ковш · водоочистка', 410, 76, 16, WR_COL.text, 600); wrTxt(c, 'фильтры ФВ-9 · ' + fmt(RATE) + ' кр', 410, 98, 15, WR_COL.dim);
    return;
  }
  wrTxt(c, 'ЗАКАЗ 4471', 20, 52, 13, WR_COL.cyan, 700);
  wrTxt(c, 'Фильтры воды для Ковша', 20, 70, 20, WR_COL.text, 600);
  const signed = S.loading === 3 && S.tAccept !== undefined, el = signed ? (S.tDone || now) - S.tAccept : 0;
  let y = wrRows(c, [
    ['заказчик', 'Ковш, водоочистка'], ['отправитель', 'склад СТ-400, док 2'], ['груз', '4 конт. по 8 ЕГ · 24 т'],
    ['ставка', fmt(RATE) + ' кр · +400 в норму'], ['норма срока', '15:00'],
    ['в пути', signed ? mmss(el) : 'с подписи приёмки', signed ? (el > NORM ? WR_COL.amber : WR_COL.green) : WR_COL.dim],
    ['риск в пути', 'на перевозчике'],
  ], 20, 104, 110, 15, 25);
  if (!S.receipt) { wrTxt(c, 'Оплата при сдаче в порту, по приёмке', 20, y + 8, 13, WR_COL.faint); return; }
  // the settlement, right column
  const R = S.receipt, X = 340, X2 = 620;
  c.fillStyle = 'rgba(95,224,255,0.06)'; c.fillRect(X - 12, 50, X2 - X + 26, 318);
  wrTxt(c, 'РАСЧЁТ КОВША', X, 58, 13, WR_COL.cyan, 700);
  y = 80;
  for (const l of R.lines.slice(0, 7)) {
    const col = l[1] < 0 ? WR_COL.orange : WR_COL.text, s = (l[1] > 0 ? '+' : l[1] < 0 ? '−' : '') + fmt(Math.abs(l[1]));
    c.font = '500 13px ' + FT; let t = l[0]; while (t.length > 8 && (c.measureText(t).width || t.length * 6.5) > 200) t = t.slice(0, -2); if (t !== l[0]) t += '…';
    wrTxt(c, t, X, y, 13, col); wrTxt(c, s, X2, y, 14, col, 600, FM, 'right'); y += 22;
  }
  c.fillStyle = WR_COL.text; c.fillRect(X, y + 2, X2 - X, 1); y += 10;
  wrTxt(c, 'ИТОГО', X, y, 16, WR_COL.text, 700); wrTxt(c, fmt(R.total) + ' кр', X2, y, 17, WR_COL.green, 700, FM, 'right'); y += 30;
  wrTxt(c, 'рейс ' + mmss(R.time) + ' · норма 15:00', X, y, 13, WR_COL.dim); y += 20;
  wrTxt(c, 'на счёте К-12: ' + fmt(S.wallet) + ' кр', X, y, 13, WR_COL.dim);
  if (S.backTaken) wrTxt(c, 'Обратный груз: картриджи → СТ-400 · 1 400 кр', 20, y + 4, 13, WR_COL.amber, 600);
}
// the cargo: the e-manifest, each container's seal as read from its lock's log, the signature of acceptance
const WR_WHERE = { stack: 'стеллаж', rack: 'стеллаж', arm: 'кран', hold: 'трюм', ramp: 'рампа', floor: 'пол ангара', lift: 'лифт', cart: 'тележка', beam: 'луч', plant: 'сдан', dropped: 'сброшен', pirates: 'у пиратов', taken: 'забрали' };
function wrCargo(c) {
  if (!S.manifest) { wrTxt(c, 'Накладных нет', 20, 56, 20, WR_COL.text, 600); wrTxt(c, 'Э-накладная придёт сюда с контрактом', 20, 90, 15, WR_COL.dim); return; }
  wrTxt(c, 'Э-НАКЛАДНАЯ № 4471', 20, 50, 15, WR_COL.cyan, 700);
  wrTxt(c, 'СТ-400, док 2 → Ковш, водоочистка · борт К-12', 200, 52, 13, WR_COL.dim);
  const cols = [20, 92, 214, 300, 404], y0 = 78;
  ['конт.', 'э-пломба', 'масса', 'где', 'пломба по журналу'].forEach((s, i) => wrTxt(c, s, cols[i], y0, 13, WR_COL.faint, 600));
  let y = y0 + 22;
  for (const x of CONT) {
    const p = PAL.find(q => q.cs.includes(x)), seen = S.sealSeen[x.id] || S.scan === 2;
    const st = !seen ? ['не осмотрена', WR_COL.faint] : x.broken ? ['вскрыта в пути', WR_COL.red] : ['цела', WR_COL.green];
    if (x.broken && seen) { c.fillStyle = 'rgba(255,106,90,0.1)'; c.fillRect(14, y - 4, 612, 24); }
    wrTxt(c, x.id, cols[0], y, 15, WR_COL.text, 700); wrTxt(c, x.seal, cols[1], y, 14, WR_COL.text, 500, FM); wrTxt(c, '6 100 кг', cols[2], y, 14, WR_COL.dim, 500, FM);
    wrTxt(c, p ? (WR_WHERE[p.where] || p.where) : '—', cols[3], y, 14, WR_COL.text); wrTxt(c, st[0], cols[4], y, 14, st[1], 600);
    if (x.cond < .95) wrTxt(c, Math.round(x.cond * 100) + '%', 610, y, 13, WR_COL.amber, 600, FM, 'right');
    y += 26;
  }
  y += 6; c.fillStyle = WR_COL.line; c.fillRect(20, y, 600, 1); y += 12;
  // acceptance
  if (S.accept) {
    const br = CONT.find(x => x.broken);
    wrTxt(c, 'ПРИНЯТО БОРТОМ К-12', 20, y, 13, WR_COL.green, 700);
    wrTxt(c, S.accept === 'clause' ? 'с оговоркой: пломба ' + (br ? br.id : '') + ' вскрыта до погрузки' : 'без замечаний: пломбы считаются целыми', 20, y + 20, 16, S.accept === 'clause' ? WR_COL.orange : WR_COL.text, 600);
    wrTxt(c, 'цифровая подпись К-12 · ключ 4F2A-91C7 · ' + mmss(S.tAccept || 0), 20, y + 46, 13, WR_COL.cyan, 500, FM);
  } else if (S.loading === 2 && S.where === 'hub') {
    const bad = CONT.filter(x => x.broken && S.sealSeen[x.id]), seen = Object.keys(S.sealSeen).length;
    wrTxt(c, 'ПРИЁМКА: груз в трюме, подпись переносит ответственность на борт', 20, y, 13, WR_COL.amber, 700);
    wrTxt(c, 'осмотрено пломб: ' + seen + ' из ' + CONT.length + (bad.length ? ' · вскрыта: ' + bad.map(x => x.id).join(', ') : ''), 20, y + 20, 14, bad.length ? WR_COL.orange : WR_COL.dim);
    wrBtn(c, 20, y + 46, 290, 38, 'Принять без замечаний', 'sign:clean', true, WR_COL.green);
    wrBtn(c, 330, y + 46, 290, 38, bad.length ? 'Принять с оговоркой по пломбе' : 'Оговорок нет: пломбы не вскрыты', 'sign:clause', !!bad.length, WR_COL.orange);
  } else wrTxt(c, S.loading < 2 ? 'Приёмка: подпись здесь, когда груз будет в трюме' : 'Приёмка не подписана', 20, y, 14, WR_COL.dim);
  if (S.backTaken) { const n = BACK.filter(b => b.where === 'hold').length; wrTxt(c, 'Обратный груз: картриджи, 2 платформы → СТ-400 · в трюме ' + n + ' из 2', 20, 350, 13, WR_COL.amber, 600); }
}
// the route: the steps of the run, the one you are on, the next thing to do and how far
const WR_STEPS = ['заказ', 'погрузка, приёмка', 'вылет', 'коридор на Ковш', 'подход к Ковшу', 'разгрузка', 'расчёт', 'последствия', 'обратный рейс', 'возвращение'];
function wrRoute(c) {
  const o = objective(), n = parseInt(o.s, 10) || 0;
  wrTxt(c, 'РЕЙС СТ-400 → КОВШ → СТ-400', 20, 50, 13, WR_COL.cyan, 700);
  WR_STEPS.forEach((s, i) => {
    const y = 74 + i * 29, k = i + 1, cur = k === n, done = n && k < n;
    if (cur) { c.fillStyle = 'rgba(95,224,255,0.16)'; c.fillRect(14, y - 5, 214, 26); c.fillStyle = WR_COL.cyan; c.fillRect(14, y - 5, 3, 26); }
    c.fillStyle = done ? WR_COL.green : cur ? WR_COL.cyan : 'rgba(95,224,255,0.25)'; c.beginPath(); c.arc(34, y + 8, 5, 0, 7); c.fill();
    if (i < WR_STEPS.length - 1) { c.fillStyle = 'rgba(95,224,255,0.2)'; c.fillRect(33, y + 14, 2, 17); }
    wrTxt(c, k + ' · ' + s, 48, y, 15, cur ? '#ffffff' : done ? WR_COL.dim : WR_COL.faint, cur ? 700 : 500);
  });
  const X = 256, W = 364;
  wrTxt(c, (o.s || '').toUpperCase(), X, 74, 13, WR_COL.dim, 600);
  let y = 94 + wrWrap(c, o.t, X, 94, W, 20, '#ffffff', 600, 25);
  if (o.i) y += 6 + wrWrap(c, o.i, X, y + 6, W, 15, WR_COL.text, 500, 20);
  if (o.at) {
    const d = o.at.distanceTo(camera.position);
    wrTxt(c, 'до цели', X, y + 20, 13, WR_COL.dim); wrTxt(c, d > 2000 ? (d / 1000).toFixed(1).replace('.', ',') + ' км' : Math.round(d) + ' м', X, y + 38, 26, WR_COL.amber, 700, FM);
  }
  // the map line at the bottom: the hub, the corridor, the port
  const yy = 336, x0 = X, x1 = X + W, legOut = S.trip === 'out';
  c.fillStyle = 'rgba(95,224,255,0.3)'; c.fillRect(x0 + 8, yy + 6, x1 - x0 - 16, 2);
  const at = S.where === 'hub' ? 0 : S.where === 'port' ? 1 : S.cor ? clamp(S.cor.u || .5, .1, .9) : .5, f = legOut ? at : 1 - at;
  for (const [u, nm] of [[0, 'СТ-400'], [1, 'Ковш']]) { c.fillStyle = WR_COL.cyan; c.fillRect(x0 + 8 + u * (x1 - x0 - 16) - 4, yy + 3, 8, 8); wrTxt(c, nm, x0 + 8 + u * (x1 - x0 - 16), yy + 16, 13, WR_COL.dim, 600, FT, u ? 'right' : 'left'); }
  wrTxt(c, 'коридор 14 км', (x0 + x1) / 2, yy + 16, 13, WR_COL.faint, 500, FT, 'center');
  c.fillStyle = '#ffa040'; c.beginPath(); c.arc(x0 + 8 + f * (x1 - x0 - 16), yy + 7, 5, 0, 7); c.fill();
}
// the ship: shield, hull, the five standard modules, power and mass
function wrShip(c) {
  const fight = CMB.on, sh = fight ? CMB.shield : 100 * MODS.shield.h, hull = CMB.hull;
  wrTxt(c, 'К-12 · СОСТОЯНИЕ', 20, 50, 13, WR_COL.cyan, 700);
  const hc = k => k > .6 ? WR_COL.green : k > .3 ? WR_COL.amber : WR_COL.red;
  wrTxt(c, 'ЩИТ', 20, 76, 14, WR_COL.dim, 600); wrBar(c, 86, 80, 200, 10, sh / 100, WR_COL.cyan); wrTxt(c, Math.round(sh) + '', 300, 75, 15, WR_COL.text, 700, FM);
  wrTxt(c, 'КОРПУС', 20, 102, 14, WR_COL.dim, 600); wrBar(c, 86, 106, 200, 10, hull / 100, hc(hull / 100)); wrTxt(c, Math.round(hull) + '', 300, 101, 15, WR_COL.text, 700, FM);
  wrTxt(c, 'МОДУЛИ', 20, 136, 13, WR_COL.faint, 700);
  MOD_KEYS.forEach((k, i) => {
    const m = MODS[k], y = 158 + i * 34;
    wrTxt(c, m.name, 20, y, 14, m.h <= 0 ? WR_COL.red : WR_COL.text, 600);
    wrBar(c, 20, y + 19, 266, 6, m.h, hc(m.h)); wrTxt(c, m.h <= 0 ? 'ОТКАЗ' : Math.round(m.h * 100) + '%', 300, y + 12, 14, hc(m.h), 700, FM);
  });
  const X = 360;
  wrRows(c, [
    ['питание', S.power ? 'основная шина' : 'береговое', S.power ? WR_COL.green : WR_COL.amber],
    ['масса', shipMass().toFixed(1).replace('.', ',') + ' т'],
    ['разгон', (THRUST / shipMass() * cmbThrustK()).toFixed(1).replace('.', ',') + ' м/с²'],
    ['захваты', S.clamped ? 'на стоянке' : 'в полёте'],
    ['трюм', PAL.filter(p => p.where === 'hold').length + BACK.filter(b => b.where === 'hold').length + ' платф. из 8'],
  ], X, 76, 96, 15, 26);
  if (fight) {
    wrTxt(c, 'ЭНЕРГИЯ', X, 222, 13, WR_COL.faint, 700);
    [['оружие', 'w'], ['щит', 's'], ['двигатель', 'e']].forEach(([n, k], i) => {
      const y = 244 + i * 24; wrTxt(c, n, X, y, 14, WR_COL.dim);
      for (let j = 0; j < 4; j++) { c.fillStyle = j < (CMB.pip[k] || 0) ? WR_COL.cyan : 'rgba(95,224,255,0.15)'; c.fillRect(X + 100 + j * 22, y + 3, 18, 10); }
    });
  }
  if (WEAR.length) { const w = WEAR[WEAR.length - 1]; wrTxt(c, 'журнал: ' + (MODS[w.mod] ? MODS[w.mod].short : w.mod) + ' · ' + w.src, X, 334, 13, WR_COL.amber); }
}
// the fight: body and armour, the gun and its magazines, the plan of where you are (the ship's deck, the tug's rooms)
function wrPlan() {
  if (FOOT.on && typeof bdPlan === 'function') { try { const p = bdPlan(); if (p && /Жадный/.test(p.name)) return p; } catch (e) { /* not in a boarding */ } }   // the tug's rooms; our own decks below, with names
  if (!V2ON || !V2.R || P.mode === 'cart') return null;
  const l = P.mode === 'seat' ? SEAT_EYE.clone() : SHIP.worldToLocal(V(P.pos.x, P.pos.y + .2, P.pos.z));
  if (Math.abs(l.x) > 12 || l.z < -50 || l.z > 36 || l.y < -1 || l.y > 9) return null;
  const up = l.y > (V2.D.low + V2.D.up) / 2, rs = Object.entries(V2.R).filter(([, r]) => (r.y0 > 5) === up);
  const NM = { bridge: 'мостик', support: 'посты', pods: 'капсулы', liftF: 'лифт', rec: 'кают-комп.', quarters: 'каюты', eng: 'машинное', bayF: 'оружейная', bayM: 'десантный', hold: 'трюм' };
  return { name: up ? 'К-12 · верхняя палуба' : 'К-12 · нижняя палуба', x0: -6, x1: 6, z0: -49, z1: 35, rooms: rs.map(([k, r]) => [-r.w, r.z0, r.w, r.z1, NM[k] || '']), mx: l.x, mz: l.z, loot: [] };
}
function wrFight(c) {
  const hk = FOOT.hp / 100, col = hk > .6 ? WR_COL.green : hk > .3 ? WR_COL.amber : WR_COL.red;
  // the body, its colour from health, the armour as the frame round the chest
  c.globalAlpha = .85; c.fillStyle = col;
  const bx = 40, by = 60; c.beginPath(); c.arc(bx + 30, by + 14, 12, 0, 7); c.fill(); c.fillRect(bx + 14, by + 30, 32, 56); c.fillRect(bx, by + 32, 11, 50); c.fillRect(bx + 49, by + 32, 11, 50); c.fillRect(bx + 15, by + 89, 13, 58); c.fillRect(bx + 32, by + 89, 13, 58);
  c.globalAlpha = 1; c.strokeStyle = WR_COL.cyan; c.lineWidth = 2.5; c.strokeRect(bx + 11, by + 27, 38, 62 * FOOT.armor / 50 + .01);
  let y = 226;
  wrTxt(c, 'ЗДОРОВЬЕ', 20, y, 13, WR_COL.dim, 600); wrBar(c, 20, y + 18, 120, 6, hk, col); wrTxt(c, Math.ceil(FOOT.hp) + '', 150, y + 10, 15, WR_COL.text, 700, FM);
  y += 38; wrTxt(c, 'БРОНЯ', 20, y, 13, WR_COL.dim, 600); wrBar(c, 20, y + 18, 120, 6, FOOT.armor / 50, WR_COL.cyan); wrTxt(c, Math.ceil(FOOT.armor) + '', 150, y + 10, 15, WR_COL.text, 700, FM);
  y += 40;
  if (FOOT.on) {
    wrTxt(c, FGUN.name, 20, y, 14, WR_COL.text, 600);
    let x = 20; for (let i = 0; i < FOOT.mags; i++) { c.fillStyle = WR_COL.text; c.fillRect(x, y + 22, 7, 14); x += 11; }
    wrTxt(c, FOOT.ammo + ' в магазине', x + 6, y + 21, 14, '#ffc080', 600, FM);
  } else wrWrap(c, 'Оружие в оружейной у шлюза. В бою на борту выдаётся ПП-7', 20, y, 170, 13, WR_COL.dim);
  // the plan
  const plan = wrPlan(), ox = 220, oy = 56, W_ = 400, H_ = 290;
  c.strokeStyle = 'rgba(95,224,255,0.18)'; c.lineWidth = 1; c.strokeRect(ox - 6, oy - 6, W_ + 12, H_ + 12);
  if (!plan) { wrTxt(c, 'План отсеков: на борту К-12 или «Жадного»', ox + W_ / 2, oy + H_ / 2 - 8, 14, WR_COL.faint, 500, FT, 'center'); return; }
  // ship plans are long along z: draw z across, x down, so the deck fills the panel
  const across = (plan.z1 - plan.z0) > (plan.x1 - plan.x0) * 1.6;
  const spanA = across ? plan.z1 - plan.z0 : plan.x1 - plan.x0, spanB = across ? plan.x1 - plan.x0 : plan.z1 - plan.z0;
  const s = Math.min(W_ / spanA, (H_ - 24) / spanB), offA = ox + (W_ - spanA * s) / 2, offB = oy + 4 + (H_ - 24 - spanB * s) / 2;
  const mp = (px, pz) => across ? [offA + (pz - plan.z0) * s, offB + (px - plan.x0) * s] : [offA + (px - plan.x0) * s, offB + (pz - plan.z0) * s];
  c.strokeStyle = 'rgba(95,224,255,0.6)'; c.lineWidth = 1.5;
  for (const r of plan.rooms) {
    const a = mp(r[0], r[1]), b = mp(r[2], r[3]), x = Math.min(a[0], b[0]), yy = Math.min(a[1], b[1]), w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]);
    c.fillStyle = 'rgba(95,224,255,0.05)'; c.fillRect(x, yy, w, h); c.strokeRect(x, yy, w, h);
    if (r[4] && w > 34) wrTxt(c, r[4], x + w / 2, yy + h / 2 - 7, 12, WR_COL.dim, 500, FT, 'center');
  }
  for (const l of plan.loot || []) { const q = mp(l.x, l.z); c.fillStyle = WR_COL.green; c.fillRect(q[0] - 3, q[1] - 3, 6, 6); }
  if (FOOT.on) for (const m of FOOT.men) { if (m.st === 'off' || !FOOT.seen.has(m)) continue; const q = mp(m.lx, m.lz); c.fillStyle = m.st === 'down' ? '#5f6b70' : m.st === 'yield' ? WR_COL.amber : WR_COL.red; c.beginPath(); c.arc(q[0], q[1], 4, 0, 7); c.fill(); }
  const me = mp(plan.mx, plan.mz), yaw = P.mode === 'seat' ? 0 : P.yaw - (SHIP ? new T.Euler().setFromQuaternion(SHIP.quaternion, 'YXZ').y : 0);
  c.fillStyle = '#ffa040'; c.beginPath(); c.arc(me[0], me[1], 5, 0, 7); c.fill();
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw), d2 = across ? [dz, dx] : [dx, dz];
  c.strokeStyle = '#ffa040'; c.lineWidth = 2; c.beginPath(); c.moveTo(me[0], me[1]); c.lineTo(me[0] + d2[0] * 14, me[1] + d2[1] * 14); c.stroke();
  wrTxt(c, plan.name, ox, oy + H_ - 14, 13, WR_COL.dim, 600);
  if (FOOT.on && typeof bdLootLine === 'function') { const lt = bdLootLine(); if (lt) wrTxt(c, lt, ox + W_, oy + H_ - 14, 13, WR_COL.green, 600, FT, 'right'); }
}

// the test hook (window.__slice.wrist) and the debug one
const WRIST_API = {
  open: tab => { wristToggle(true); if (tab) wristTab(tab); return WR.tab; }, close: () => wristToggle(false),
  press: id => { if (!FOOT.wristOn) return false; wristRedraw(); const r = WR.regions.find(q => q.id === id); if (!r || !r.on) return false; wristPress(id); return true; },
  state: () => ({ up: FOOT.wristOn, k: +FOOT.wrist.toFixed(2), tab: WR.tab, regions: WR.regions.filter(r => r.on).map(r => r.id) }),
  tab: wristTab, wheel: wristWheel, mouse: wristMouse, click: wristClick, WR,
};
