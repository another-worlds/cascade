
// ---------- the bench's screens: the interface moves onto the console (v4.1, решение Лёши 18 дек: «максимально на MFD») ----------
// Star Citizen keeps a ship's state on its MFDs and the interaction label at the pointer, not in a strip across the view.
// The bench does the same. «Цепи» on the pegboard over the rack: the five chains, a row lit lights its parts on the weapon.
// «Изделие» on the backdrop over the vise: name, role, mass and balance, the side schema, the bench's prediction and the
// numbers. The control strip on the desk's front apron: take off, explode, lay apart, example, leave, and the logic board's
// settings when a board stands in the frame. A screen answers the hand cursor by the region under it (the ray's uv).
// Line height on the final frame is held to the text norm of ПВ-026 (18–24 px); the test measures it.
const MFD = { list: [], by: {} };
const MFD_INK = { center: { bg: '#0c1218', bar: '#16202a', ink: '#e9e4d8', dim: '#8fa0ad', acc: '#8fd3e0', line: 'rgba(110,160,190,.12)' },
  frontier: { bg: '#15110c', bar: '#221a12', ink: '#f0c98a', dim: '#a38a66', acc: '#f2b45a', line: 'rgba(200,150,90,.12)' } };
const mfdInk = () => MFD_INK[BENCH.tier] || MFD_INK.center;
// text that never runs past its cell: the size comes down until it fits (but not below 85%, the line norm is checked on the frame)
function txtFit(g, s, x, y, size, maxW, color, weight = 500, font = FONT, align = 'left') { g.font = `${weight} ${size}px ${font}`; const w = g.measureText(s).width; let z = size; if (w > maxW) z = Math.max(size * .85, size * maxW / w); g.font = `${weight} ${z}px ${font}`; let t = s; while (g.measureText(t).width > maxW && t.length > 3) t = t.slice(0, -2) + '…'; txt(g, t, x, y, z, color, weight, font, align); }
function mfdMake(key, parent, w, h, ppm, draw, pos, rot, minFont, sc = 'hand', page = key, kf) {
  const K = kf || (sc === 'ship' ? 1.35 : 1);
  const b = board(w, h, ppm, (g, W, H) => { const r = [], c0 = MFD.cur, k0 = MFD.curKey, kk = MFD.k; MFD.cur = sc; MFD.curKey = page; MFD.k = K; draw(g, W, H, r); MFD.cur = c0; MFD.curKey = k0; MFD.k = kk; m.regions = r; }, parent); b.position.copy(pos); if (rot) b.rotation.copy(rot);
  const m = { key, board: b, w, h, regions: [], draw, minFont: minFont * K, sc }; b.userData.mfd = key; MFD.list.push(m); MFD.by[key] = m; bpick(b, 'mfd:' + key, 3); return m;
}
// a region is [x0, y0, x1, y1] in 0..1 of the canvas (y down), an id and the cursor's words for it
const reg = (r, W, H, x0, y0, x1, y1, id, words) => r.push({ x0: x0 / W, y0: y0 / H, x1: x1 / W, y1: y1 / H, id, words });
function mfdRegion(key, uv) { const m = MFD.by[key]; if (!m || !uv) return null; const x = uv.x, y = 1 - uv.y; return m.regions.find(q => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1) || null; }
// ---- one picture at every distance (Alex, 18 Dec): the drawing carries the real state and reads from the overview; the words
// are small and come readable when the player leans in (wheel or Z). Text sizes are fractions of the canvas, about 10 px on
// the overview frame and 25–50 px at 2.5–5× zoom.
const ST_COL = { ok: '#7fc89a', warn: '#f2b45a', fail: '#e0644a', na: '#3d4853' };
const SHORT = { housing: 'рама', barrel: 'ствол', emitter: 'эмиттер', rails: 'рельсы', action: 'затвор', feed: 'подача', power: 'ячейка', cap: 'конденсатор', cooler: 'радиатор', logic: 'плата', optic: 'прицел', stock: 'приклад', brake: 'тормоз', coil: 'катушка', lens: 'фокусер', shroud: 'кожух' };
const shortOf = p => p ? (p.std ? SHORT[STD[p.std].slot] || STD[p.std].name : SHORT[p.type] || p.type) : '';
// the parts of a chain in the order the energy, the round or the heat goes through them; null = a place with nothing in it yet
function chainNodes(w, key) {
  const P = w.parts, B = P.barrel, cool = P.cool || (P.aux && P.aux.type === 'cooler' ? P.aux : null), cons = P.muzzle && P.muzzle.type === 'coil' ? P.muzzle : B;
  if (key === 'mount') return [w.housing, ...Object.values(P)];
  if (key === 'feed') return [P.feed || null, P.action || null, B || null];
  if (key === 'power') return [P.power || null, ...(P.cap ? [P.cap] : []), cons || null];
  if (key === 'signal') return [{ trig: true }, ...(P.logic ? [P.logic] : []), (B && B.type === 'rails' ? P.cap : cons) || null];
  if (key === 'heat') return [B || null, cool || null];
  return [];
}
const linked = (w, a, b) => !!(a && b && w.cables.some(c => { const A = a.trig ? w.housing.uid : a.uid; return (c.a[0] === A && c.b[0] === b.uid) || (c.b[0] === A && c.a[0] === b.uid); }));
function pageChains(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H);
  const w = S.wpn[MFD.cur || 'hand'], c = w.housing ? compute(w) : null, fs = H * .055 * (MFD.k || 1);
  txt(g, 'ЦЕПИ', W * .03, H * .06, fs, k.dim, 700); g.fillStyle = c ? (c.ready ? ST_COL.ok : ST_COL.fail) : ST_COL.na; g.fillRect(W * .2, H * .045, W * .77, H * .03);
  txt(g, c ? (c.ready ? 'стреляет' : 'не стреляет') : 'рамы нет', W * .97, H * .1, fs * .85, k.dim, 500, FONT, 'right');
  const rh = H * .165;
  CHAIN_NAMES.forEach(([key, name], i) => {
    const y = H * .15 + i * rh, cy = y + rh * .5, ch = c && c.chains[key], st = ch ? ch.state : 'na', col = ST_COL[st];
    g.fillStyle = HI.key === key ? 'rgba(240,138,75,.16)' : 'rgba(255,255,255,.025)'; g.fillRect(W * .02, y + rh * .08, W * .96, rh * .84);
    g.fillStyle = col; g.fillRect(W * .02, y + rh * .08, W * .012, rh * .84);
    txt(g, name, W * .045, y + rh * .26, fs * .8, k.dim, 600);
    const nodes = c ? chainNodes(w, key) : [], x0 = W * .06, x1 = W * .95;
    if (key === 'mount') {   // every part a square, coloured by its screws: the fastening at a glance
      const n = Math.max(1, nodes.length), sw = Math.min(W * .06, (x1 - x0) / n * .7);
      nodes.forEach((p, j) => { const x = x0 + (j + .5) * (x1 - x0) / n, ss = p ? screwState(p) : 'out'; g.fillStyle = ss === 'ok' ? ST_COL.ok : ss === 'loose' ? ST_COL.warn : '#56626e'; g.fillRect(x - sw / 2, cy - sw * .35, sw, sw * .7); txt(g, shortOf(p), x, cy + sw * .55, fs * .75, k.dim, 500, FONT, 'center'); });
    } else if (st !== 'na' && nodes.length) {   // the path: a node per part, a line per cable, hollow where a part is missing
      const n = nodes.length, xs = nodes.map((_, j) => x0 + W * .05 + j * (x1 - x0 - W * .1) / Math.max(1, n - 1));
      for (let j = 0; j < n - 1; j++) { const ok = key === 'feed' ? !!(nodes[j] && nodes[j + 1]) : linked(w, nodes[j], nodes[j + 1]); g.strokeStyle = ok ? col : '#3d4853'; g.lineWidth = H * (ok ? .012 : .006); g.setLineDash(ok ? [] : [H * .02, H * .015]); g.beginPath(); g.moveTo(xs[j], cy); g.lineTo(xs[j + 1], cy); g.stroke(); g.setLineDash([]); }
      nodes.forEach((p, j) => { g.beginPath(); g.arc(xs[j], cy, H * .026, 0, 7); if (p) { g.fillStyle = col; g.fill(); } else { g.strokeStyle = '#56626e'; g.lineWidth = H * .006; g.stroke(); } txt(g, p && p.trig ? 'спуск' : p ? shortOf(p) : 'нет', xs[j], cy + H * .055, fs * .75, p ? k.dim : '#56626e', 500, FONT, 'center'); });
    } else txt(g, ch ? 'не нужна этому оружию' : '—', W * .5, cy, fs * .7, '#56626e', 500, FONT, 'center');
    reg(r, W, H, 0, y, W, y + rh, 'chain:' + key, [name[0] + name.slice(1).toLowerCase() + ': ' + (ch ? { ok: 'норма', warn: 'замечание', fail: 'не работает', na: 'не нужна' }[st] : 'нет рамы'), (ch ? ch.text : '') + ' · нажми: подсветить детали цепи']);
  });
}
// ---- «Изделие»: the weapon from the side, its centre of mass against the grip, and its numbers as bars against a yardstick
function pageSchema(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], fs = H * .055 * (MFD.k || 1); g.fillStyle = k.bg; g.fillRect(0, 0, W, H);
  if (!w.housing) { g.strokeStyle = '#3d4853'; g.setLineDash([H * .03, H * .02]); g.lineWidth = H * .008; g.strokeRect(W * .05, H * .3, W * .4, H * .3); g.setLineDash([]); txt(g, 'тиски пусты: рама со стойки, модель со стенда или своя сборка', W * .5, H * .85, fs, k.dim, 500, FONT, 'center'); reg(r, W, H, 0, 0, W, H, 'item', ['Экран «Изделие»', 'покажет оружие, когда в тисках будет рама']); return; }
  const c = compute(w), role = weaponRole(w, c);
  // the role as a coloured band across the top: one colour per role, the same as on the stand's tags
  g.fillStyle = roleColor(role); g.fillRect(0, 0, W, H * .035);
  txt(g, weaponClass(w, c), W * .02, H * .1, fs * 1.15, k.ink, 700); txt(g, (role || 'без ствола') + ' · рама Р-' + w.housing.p.size + ' · ' + fmt(c.kg, c.kg < 10 ? 2 : 0) + ' кг', W * .53, H * .1, fs * .9, k.dim, 500, FONT, 'right');
  g.save(); g.translate(W * .01, H * .16); drawSchema(g, W * .53, H * .8); g.restore();
  // bars: what the bench predicts, against the yardstick of the hand scale
  const rows = c.mode ? statRows(c, 'hand').filter(q => q[0] !== 'kg' && STAT_REF[q[0]]) .slice(0, 7) : [], bx = W * .57, bw = W * .4, rh2 = H * .8 / Math.max(5, rows.length);
  rows.forEach((q, i) => { const y = H * .17 + i * rh2, f = statFrac(q[0], c.st[q[0] === 'heatkw' ? 'heatKw' : q[0] === 'energy' && c.mode === 'rail' ? 'energy' : q[0]]);
    txt(g, q[1], bx, y + rh2 * .25, fs * .78, k.dim, 500); txt(g, q[2], bx + bw, y + rh2 * .25, fs * .78, k.ink, 600, MONO, 'right');
    g.fillStyle = '#1f2a35'; g.fillRect(bx, y + rh2 * .52, bw, rh2 * .28); if (f != null) { g.fillStyle = f > .66 ? ST_COL.ok : f > .33 ? k.acc : ST_COL.warn; g.fillRect(bx, y + rh2 * .52, bw * f, rh2 * .28); } });
  if (!c.mode) txt(g, 'нет ствола: стрелять нечем', bx, H * .5, fs, ST_COL.warn, 600);
  if (c.issues.length) { g.fillStyle = c.issues[0][0] === 'fail' ? ST_COL.fail : ST_COL.warn; g.beginPath(); g.arc(W * .97, H * .1, H * .03, 0, 7); g.fill(); }
  const pr = predictLine(w);
  reg(r, W, H, 0, 0, W, H, 'item', [weaponClass(w, c) + (role ? ' · ' + role : ''), (pr ? 'расчёт верстака: ' + pr + '. ' : '') + (c.issues.length ? '! ' + c.issues[0][1] : 'стенд проверит расчёт')]);
}
// ---- the control strip: a pictogram per action, the key under it small; the logic board's settings as switches
const MFD_BTNS = [['off', 'снять', 'E'], ['xp', 'разнос', 'V'], ['model', 'разобрать', ''], ['all', 'всё', ''], ['undo', 'откат', ''], ['ex', 'пример', 'H'], ['exit', 'выйти', 'Q']];
function icon(g, id, x, y, s, col) {
  g.strokeStyle = col; g.fillStyle = col; g.lineWidth = s * .12; g.lineCap = 'round'; g.beginPath();
  if (id === 'off') { g.moveTo(x, y + s * .5); g.lineTo(x, y - s * .45); g.moveTo(x - s * .35, y - s * .1); g.lineTo(x, y - s * .45); g.lineTo(x + s * .35, y - s * .1); }
  else if (id === 'xp') { for (const [dx, dy] of [[-.45, -.3], [.45, -.3], [-.45, .3], [.45, .3]]) g.rect(x + dx * s - s * .14, y + dy * s - s * .14, s * .28, s * .28); }
  else if (id === 'model') { g.moveTo(x - s * .5, y - s * .2); g.lineTo(x + s * .5, y - s * .2); g.moveTo(x - s * .5, y + s * .2); g.lineTo(x + s * .1, y + s * .2); g.moveTo(x + s * .2, y + s * .05); g.lineTo(x + s * .45, y + s * .35); }
  else if (id === 'ex') { g.setLineDash([s * .12, s * .1]); g.rect(x - s * .45, y - s * .25, s * .9, s * .5); }
  else if (id === 'all') { for (const dy of [-.3, 0, .3]) { g.moveTo(x - s * .45, y + dy * s); g.lineTo(x + s * .45, y + dy * s); } g.moveTo(x + s * .25, y - s * .5); g.lineTo(x + s * .45, y - s * .3); }
  else if (id === 'undo') { g.arc(x, y, s * .38, Math.PI * 1.1, Math.PI * 2.6); g.moveTo(x - s * .38, y - s * .13); g.lineTo(x - s * .5, y + s * .1); g.moveTo(x - s * .38, y - s * .13); g.lineTo(x - s * .15, y - s * .05); }
  else if (id === 'exit') { g.rect(x - s * .3, y - s * .45, s * .45, s * .9); g.moveTo(x + s * .05, y); g.lineTo(x + s * .55, y); g.moveTo(x + s * .35, y - s * .2); g.lineTo(x + s * .55, y); g.lineTo(x + s * .35, y + s * .2); }
  g.stroke(); g.setLineDash([]);
}
function drawControls(g, W, H, r) {
  // the legend plate over the real controls: each pictogram stands right above its button, the logic board's three
  // controls on the right with their state drawn small; clicking the plate works like the button under it
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], L = w.parts.logic, Wm = 1.36; g.fillStyle = k.bg; g.fillRect(0, 0, W, H);
  const fx = x => (x + Wm / 2) / Wm * W, fs = H * .15 * (MFD.k || 1), live = mechLive(w);
  const nb = MFD_BTNS.length; MFD_BTNS.forEach(([id, label, key], i) => { const cx = fx(-Wm / 2 + (i + .5) * (Wm * .62 / nb) + .01), bw = W * .62 / nb, hot = MFD.hot === id, on = id === 'xp' && LOOK.explode;
    icon(g, id, cx, H * .38, H * .34, !live[id] ? '#3d4853' : on || hot ? '#F08A4B' : k.ink); txt(g, label + (key ? ' · ' + key : ''), cx, H * .8, fs, live[id] ? k.dim : '#3d4853', 500, FONT, 'center');
    reg(r, W, H, cx - bw / 2, 0, cx + bw / 2, H, 'btn:' + id, [label[0].toUpperCase() + label.slice(1) + (key ? ` (${key})` : ''), live[id] ? 'нажми (или кнопку под надписью)' : 'сейчас нечего']); });
  const lx = Wm * .5 - Wm * .19; g.strokeStyle = '#2a3642'; g.lineWidth = 2; g.strokeRect(fx(lx - .15), H * .06, fx(lx + .2) - fx(lx - .15), H * .88);
  if (!L) { txt(g, 'плата управления не установлена', fx(lx + .02), H * .5, fs, '#56626e', 500, FONT, 'center'); return; }
  [['l:mode', lx - .1, 'режим', ['один', 'очередь 3', 'авто'][w.logic.mode]], ['l:cut', lx + .04, 'отсечка', w.logic.cut ? w.logic.cut + '% нагрева' : 'выкл'], ['l:auto', lx + .15, 'автоспуск', w.logic.auto ? 'вкл' : 'выкл']].forEach(([id, x, label, val]) => {
    const cx = fx(x); txt(g, label, cx, H * .3, fs, k.dim, 600, FONT, 'center'); txt(g, val, cx, H * .55, fs, k.acc, 600, MONO, 'center');
    reg(r, W, H, cx - W * .05, 0, cx + W * .05, H, 'btn:' + id, ['Плата: ' + label + ' — ' + val, 'нажми, чтобы переключить']); });
}
// ---- the stand's header: six places, each a tile in its role's colour; on the peg, in the hands, in the vise, at a glance
function drawStandHead(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H); const n = BENCH.standSlots.length, tw = W / n, fs = H * .2 * (MFD.k || 1);
  BENCH.standSlots.forEach((s, i) => { const it = s.item || s.left, x = i * tw, where = s.item ? 'на стенде' : it ? it.where : 'пусто', col = it ? roleColor(it.role) : '#33404c';
    g.fillStyle = s.item ? col : 'rgba(255,255,255,.05)'; g.fillRect(x + tw * .06, H * .14, tw * .88, H * .42); if (!s.item && it) { g.strokeStyle = col; g.lineWidth = H * .04; g.strokeRect(x + tw * .06, H * .14, tw * .88, H * .42); }
    txt(g, it ? it.role : '—', x + tw / 2, H * .7, fs, k.ink, 600, FONT, 'center'); txt(g, where, x + tw / 2, H * .88, fs * .85, s.item ? k.dim : '#f2b45a', 500, FONT, 'center');
    reg(r, W, H, x, 0, x + tw, H, 'slot:' + i, [it ? it.name + ' · ' + it.role : 'Пустое место', s.item ? 'на стенде · нажми на модель: взять или в тиски' : it ? 'сейчас: ' + where : '']); });
}
// ---- the bench's log on the stand's base, bottom left: the last things done, a glyph each, the words small
const EV_ICON = { installed: ['+', '#8fd3e0'], screwed: ['◎', '#7fc89a'], cable: ['~', '#f2c14e'], took: ['↑', '#F08A4B'], strip: ['⇶', '#c9b36a'], measured: ['◉', '#7fc89a'], shroud: ['▭', '#9bb85a'], tier: ['◆', '#b58ad6'], stamped: ['✦', '#2f8fd8'], proof: ['!', '#e0644a'] };
function drawLog(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H); const fs = H * .075 * (MFD.k || 1), L = (S.events || []).slice(-6).reverse();
  txt(g, 'журнал верстака', W * .03, H * .09, fs, k.dim, 600);
  L.forEach((e, i) => { const y = H * .25 + i * H * .125, [ic, col] = EV_ICON[e.kind] || ['·', k.dim]; g.fillStyle = col; g.globalAlpha = 1 - i * .12; g.fillRect(W * .03, y - H * .05, H * .1, H * .1); g.globalAlpha = 1;
    txt(g, ic, W * .03 + H * .05, y, H * .085, k.bg, 700, FONT, 'center'); txt(g, e.text, W * .03 + H * .15, y, fs, k.dim, 500); });
  if (!L.length) txt(g, 'пока пусто', W * .03, H * .3, fs, '#56626e', 500);
  reg(r, W, H, 0, 0, W, H, 'log', ['Журнал верстака', L.length ? L.map(e => e.text).join(' · ') : 'что сделано у верстака']);
}
// ---- under the rack, bottom right: how many parts each row holds, on the rack and in the drawer, a bar per role
function drawRackStock(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H); const rows = BENCH.rows, n = rows.length, bw = W * .92 / n, fs = H * .08 * (MFD.k || 1);
  const cnt = {}; for (const p of S.tray.hand) { const ro = roleOf(p); cnt[ro] = cnt[ro] || [0, 0]; cnt[ro][p.drawer ? 1 : 0]++; }
  const max = Math.max(4, ...Object.values(cnt).map(v => v[0] + v[1]));
  txt(g, 'на стойке · в ящике', W * .04, H * .09, fs, k.dim, 600); txt(g, `всего ${S.tray.hand.length}`, W * .96, H * .09, fs, k.dim, 600, FONT, 'right');
  rows.forEach((ro, i) => { const [a, b] = cnt[ro.role] || [0, 0], x = W * .04 + i * bw, base = H * .82, hh = H * .6, lit = S.selSock && rowsFor(S.selSock).includes(ro.role);
    g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(x + bw * .12, base - hh, bw * .76, hh);
    g.fillStyle = lit ? '#F08A4B' : k.acc; g.fillRect(x + bw * .12, base - hh * a / max, bw * .76, hh * a / max);
    g.fillStyle = '#56626e'; g.fillRect(x + bw * .12, base - hh * (a + b) / max, bw * .76, hh * b / max);
    txt(g, ro.name.slice(0, 4).toLowerCase(), x + bw / 2, H * .91, fs * .8, k.dim, 500, FONT, 'center');
    reg(r, W, H, x, 0, x + bw, H, 'row:' + ro.role, [ro.name + `: ${a} на стойке, ${b} в ящике`, 'ряд стойки']); });
}

// ======== v4.1b: the screens become instruments (Alex: «намного сильнее усложним экраны, визуализации и кнопки… удиви») ========
// Each big screen sits in a bezel with physical soft-keys down its sides, the way a fighter's or a Star Citizen ship's MFD
// pages: a key's label is drawn on the glass next to it, its lamp lit on the page in view. Every page draws the weapon's
// real numbers; the words are small and come readable when leaning in.
MFD.page = { item: 'overview', chains: 'chains', itemS: 'overview', chainsS: 'chains' };
const PAGES = { item: [['overview', 'ОБЗОР'], ['ballistics', 'БАЛЛИСТИКА'], ['schema', 'СХЕМА'], ['passport', 'ПАСПОРТ']], chains: [['chains', 'ЦЕПИ'], ['energy', 'ЭНЕРГИЯ'], ['heat', 'ТЕПЛО'], ['torque', 'КРЕПЁЖ']] }; PAGES.itemS = PAGES.item; PAGES.chainsS = PAGES.chains;
const SLOT_COL = { housing: '#9fb3c2', barrel: '#8fd3e0', action: '#c9b36a', feed: '#9bb85a', power: '#e0644a', cap: '#e0644a', cool: '#5aa8e8', aux: '#5aa8e8', logic: '#f2c14e', optic: '#b58ad6', stock: '#8a96a2', muzzle: '#6fb0e8', shroud: '#56626e' };
function grid(g, x, y, w, h, step, col) { g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); for (let i = x; i <= x + w + .1; i += step) { g.moveTo(i, y); g.lineTo(i, y + h); } for (let j = y; j <= y + h + .1; j += step) { g.moveTo(x, j); g.lineTo(x + w, j); } g.stroke(); }
// the soft-key labels along an edge: a tab on the glass by each key, the page in view lit
function softLabels(g, W, H, key, side, colW) {
  // vertical tabs in their own column along the edge, as the legends of a real MFD's option keys: never over the content
  const k = mfdInk(), P = PAGES[key], cw = colW || W * .05, fs = Math.min(cw * .42, H * .045);
  g.fillStyle = '#0a0f14'; g.fillRect(side === 'L' ? 0 : W - cw, 0, cw, H);
  P.forEach(([id, label], i) => { const y = H * (.2 + i * .2), on = MFD.page[key] === id, x = side === 'L' ? 0 : W - cw;
    g.fillStyle = on ? k.acc : '#2a3642'; g.fillRect(x, y - H * .085, cw * .12, H * .17);
    g.save(); g.translate(x + cw * .58, y); g.rotate(-Math.PI / 2); txt(g, label, 0, 0, fs, on ? k.acc : '#6c7884', 700, FONT, 'center'); g.restore(); });
}
// a 240° arc gauge with ticks, a value arc, the value and its label small
function arcGauge(g, cx, cy, R, f, col, val, label, fs) {
  const a0 = Math.PI * .75, a1 = Math.PI * 2.25, k = mfdInk(); g.lineCap = 'butt';
  g.strokeStyle = '#22303c'; g.lineWidth = R * .16; g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
  if (f != null) { g.strokeStyle = col; g.beginPath(); g.arc(cx, cy, R, a0, a0 + (a1 - a0) * f); g.stroke(); }
  g.strokeStyle = '#4a5866'; g.lineWidth = 1.2; for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * i / 10, r0 = R * (i % 5 ? .7 : .62); g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * R * .78, cy + Math.sin(a) * R * .78); g.stroke(); }
  txt(g, val, cx, cy, fs, k.ink, 600, MONO, 'center'); txt(g, label, cx, cy + R * .95, fs * .85, k.dim, 500, FONT, 'center');
}
// the weapon as a point cloud from its own drawn geometry, each part in its socket's colour: a hologram of the real thing
function pointCloud(g, x0, y0, w0, h0, w) {
  // the weapon from the side in its own triangles, each part a translucent fill and a fine edge in its socket's colour:
  // a blueprint hologram of the real geometry, not a drawing of it
  const tris = []; w.group.updateMatrixWorld(true); const inv = w.group.matrixWorld.clone().invert(), _v = new T.Vector3(), mm = new T.Matrix4();
  const add = (pt, col) => { pt.mesh.updateMatrixWorld(true); pt.mesh.traverse(m => { if (!drawn(m)) return; mm.multiplyMatrices(inv, m.matrixWorld); const pa = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : pa.count, st = Math.max(1, Math.floor(n / 3 / 500)) * 3;
    for (let i = 0; i + 2 < n; i += st) { const t = []; for (let j = 0; j < 3; j++) { _v.fromBufferAttribute(pa, ix ? ix.getX(i + j) : i + j).applyMatrix4(mm); t.push(_v.z, _v.y); } tris.push([t, col]); } }); };
  add(w.housing, SLOT_COL.housing); for (const s in w.parts) add(w.parts[s], SLOT_COL[s] || '#8fa0ad');
  if (!tris.length) return null; let z0 = 1e9, z1 = -1e9, ya = 1e9, yb = -1e9; for (const [t] of tris) for (let j = 0; j < 6; j += 2) { z0 = Math.min(z0, t[j]); z1 = Math.max(z1, t[j]); ya = Math.min(ya, t[j + 1]); yb = Math.max(yb, t[j + 1]); }
  const k = Math.min(w0 / (z1 - z0 || 1), h0 / (yb - ya || 1)) * .96, ox = x0 + w0 / 2 - (z0 + z1) / 2 * k, oy = y0 + h0 / 2 + (ya + yb) / 2 * k, X = z => ox + z * k, Y = y => oy - y * k;
  g.lineWidth = .6; for (const [t, col] of tris) { g.beginPath(); g.moveTo(X(t[0]), Y(t[1])); g.lineTo(X(t[2]), Y(t[3])); g.lineTo(X(t[4]), Y(t[5])); g.closePath(); g.fillStyle = col; g.globalAlpha = .07; g.fill(); g.strokeStyle = col; g.globalAlpha = .22; g.stroke(); } g.globalAlpha = 1;
  return { X, Y, k };
}
function pageOverview(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], c = compute(w), role = weaponRole(w, c), fs = H * .056 * (MFD.k || 1), L = W * .065, R2 = W * .985;
  g.fillStyle = roleColor(role); g.fillRect(L, 0, R2 - L, H * .025);
  txt(g, weaponClass(w, c), L + W * .01, H * .08, fs * 1.2, k.ink, 700); txt(g, `${role || 'без ствола'} · ${w.scale === 'ship' ? 'лафет ' + SC.ship.size[w.housing.p.size - 1] : 'рама Р-' + w.housing.p.size} · ${fmt(c.kg, c.kg < 10 ? 2 : 0)} кг`, R2 - W * .01, H * .08, fs, k.dim, 500, FONT, 'right');
  const bx = L + W * .005, by = H * .15, bw = (R2 - L) * .56, bh = H * .62; grid(g, bx, by, bw, bh, H * .05, 'rgba(110,160,190,.07)');
  const pc = pointCloud(g, bx, by, bw, bh, w);
  if (pc && c.comZ != null) { const H0 = housingDef(w.scale, w.housing.p.size), gx = w.scale === 'hand' ? pc.X(H0.grip[0]) : pc.X(0), cx = pc.X(c.comZ), yb = by + bh - H * .03;
    g.strokeStyle = '#6f8696'; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(gx, by + H * .02); g.lineTo(gx, yb); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#e6c440'; g.beginPath(); g.moveTo(cx, yb - H * .045); g.lineTo(cx - H * .025, yb); g.lineTo(cx + H * .025, yb); g.fill(); txt(g, 'ЦТ', cx, yb + H * .03, fs * .8, '#e6c440', 700, FONT, 'center'); txt(g, 'рукоять', gx, by + H * .03, fs * .75, '#6f8696', 500, FONT, 'center'); }
  // six arc gauges: what the weapon does, against the yardstick of the hand scale
  const rows = c.mode ? statRows(c, w.scale).filter(q => STAT_REF[q[0]] && q[0] !== 'kg').slice(0, 6) : [], gx0 = L + (R2 - L) * .6, gw = (R2 - gx0) / 3, R = Math.min(gw * .32, H * .13);
  rows.forEach((q, i) => { const cx = gx0 + (i % 3 + .5) * gw, cy = by + H * .14 + Math.floor(i / 3) * H * .34, f = statFrac(q[0], c.st[q[0] === 'heatkw' ? 'heatKw' : q[0]], w.scale);
    arcGauge(g, cx, cy, R, f, f == null ? '#56626e' : f > .66 ? ST_COL.ok : f > .33 ? k.acc : ST_COL.warn, q[2].split(' ')[0], q[1], fs * .9); });
  // the strip of chain lamps and the prediction under the hologram
  CHAIN_NAMES.forEach(([key, name], i) => { const ch = c.chains[key], x = bx + i * bw / 5; g.fillStyle = ST_COL[ch ? ch.state : 'na']; g.fillRect(x + 2, by + bh + H * .04, bw / 5 - 4, H * .025); txt(g, name.toLowerCase(), x + bw / 10, by + bh + H * .1, fs * .75, k.dim, 500, FONT, 'center'); });
  const pr = predictLine(w); if (pr) txt(g, 'расчёт: ' + pr, gx0, H * .93, fs * .78, k.acc, 500, MONO);
  reg(r, W, H, L, 0, R2, H, 'item', [weaponClass(w, c) + (role ? ' · ' + role : ''), (pr ? 'расчёт верстака: ' + pr + '. ' : '') + (c.issues.length ? '! ' + c.issues[0][1] : 'стенд проверит расчёт')]);
}
// ballistics, arcade (SC-like): the projectile's drop over range, time of flight at 25/50/100 m, the spread cone; the model
// of the same role on the stand drawn dashed as the yardstick
function pageBallistics(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], c = compute(w), fs = H * .055 * (MFD.k || 1), L = W * .065, R2 = W * .985; txt(g, 'БАЛЛИСТИКА · снаряд', L + W * .01, H * .07, fs * 1.1, k.ink, 700);
  if (!c.mode) { txt(g, 'нет ствола', W * .5, H * .5, fs, ST_COL.warn, 600, FONT, 'center'); return; }
  const v = c.st.projV || 1, role = weaponRole(w, c), ref = STANDING.find(it => it && it.role === role && it.w !== w);
  txt(g, `${fmt(v)} м/с${c.mode === 'beam' ? ' · лазерный снаряд' : c.mode === 'rail' ? ' · болванка' : ''}`, R2 - W * .01, H * .07, fs, k.acc, 600, MONO, 'right');
  const px = L + W * .05, py = H * .16, pw = (R2 - L) * .62, ph = H * .62, D = w.scale === 'ship' ? 600 : 150, maxDrop = Math.max(.05, 4.905 * (D / v) ** 2 * 1.25, ref && ref.c.st.projV ? 4.905 * (D / ref.c.st.projV) ** 2 * 1.1 : 0), X = d => px + d / D * pw, Y = dr => py + dr / maxDrop * ph;
  grid(g, px, py, pw, ph, pw / 6, 'rgba(110,160,190,.08)'); g.strokeStyle = '#3d4853'; g.strokeRect(px, py, pw, ph);
  for (const d of [0, 1, 2, 3, 4, 5, 6].map(i => i * D / 6)) txt(g, d + ' м', X(d), py + ph + H * .04, fs * .75, k.dim, 500, FONT, 'center');
  for (let i = 0; i <= 4; i++) { const dr = maxDrop * i / 4; txt(g, fmt(dr * 100, dr < .1 ? 1 : 0) + ' см', px - W * .008, Y(dr), fs * .75, k.dim, 500, FONT, 'right'); }
  const curve = (vv, col, dash) => { g.strokeStyle = col; g.lineWidth = 2.2; g.setLineDash(dash || []); g.beginPath(); for (let d = 0; d <= D; d += 2) { const t = d / vv, dr = Math.min(maxDrop, 4.905 * t * t); d ? g.lineTo(X(d), Y(dr)) : g.moveTo(X(d), Y(dr)); } g.stroke(); g.setLineDash([]); };
  // the spread cone around the line of sight: the bench's spread at 25 m, opening linearly
  g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip();
  const sp = (c.st.spread || 0) / 100, cone = d => sp * d / 25; g.fillStyle = 'rgba(143,211,224,.08)'; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(D), Y(0) - cone(D) / maxDrop * ph / 2); g.lineTo(X(D), Y(0) + cone(D) / maxDrop * ph / 2); g.fill();
  if (ref && ref.c.st.projV) curve(ref.c.st.projV, '#6c7884', [6, 5]); curve(v, k.acc); g.restore();
  for (const d of (w.scale === 'ship' ? [100, 320, 600] : [25, 50, 100])) { const t = d / v; g.fillStyle = k.ink; g.beginPath(); g.arc(X(d), Y(Math.min(maxDrop, 4.905 * t * t)), 3.5, 0, 7); g.fill(); txt(g, `${fmt(t * 1000)} мс`, X(d), Y(Math.min(maxDrop, 4.905 * t * t)) - H * .04, fs * .75, k.ink, 600, MONO, 'center'); }
  // the right column: hits per magazine, energy at range (arcade falloff to 60% at 150 m), the yardstick's name
  const cx = px + pw + W * .04; let y = py + H * .02;
  const row = (a, b) => { txt(g, a, cx, y, fs * .8, k.dim, 500); txt(g, b, R2 - W * .01, y, fs * .85, k.ink, 600, MONO, 'right'); y += H * .085; };
  row('скорость', fmt(v) + ' м/с'); row('до 100 м', fmt(100 / v * 1000) + ' мс'); row('падение на 100 м', fmt(Math.min(999, 4.905 * (100 / v) ** 2 * 100)) + ' см'); row('кучность', fmt(c.st.spread || 0, 1) + ' см/25 м');
  if (c.st.energy) { row('энергия у дула', fmtE(c.st.energy)); row('на 150 м', fmtE(c.st.energy * .6)); }
  txt(g, ref ? `пунктир: ${ref.name} со стенда` : 'эталона этой роли на стенде нет', cx, H * .92, fs * .75, '#6c7884', 500);
  reg(r, W, H, L, 0, R2, H, 'item', ['Баллистика: ' + fmt(v) + ' м/с', `до 100 м за ${fmt(100 / v * 1000)} мс, падение ${fmt(4.905 * (100 / v) ** 2 * 100)} см; пунктир — модель этой роли со стенда`]);
}
function pagePassport(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], c = compute(w), fs = H * .055 * (MFD.k || 1), L = W * .065, R2 = W * .985, it = w.item;
  txt(g, 'ПАСПОРТ', L + W * .01, H * .07, fs * 1.1, k.ink, 700);
  const pm = it ? passportMeta(it) : { role: weaponRole(w, c) || '—', frame: `Р-${w.housing.p.size}`, made: BENCH.tier === 'frontier' ? 'фронтир' : 'центр', serial: null, why: 'ещё не снято с тисков' };
  const box = (x, y, ww, label, val, col) => { g.strokeStyle = '#2a3642'; g.strokeRect(x, y, ww, H * .13); txt(g, label, x + W * .008, y + H * .035, fs * .75, k.dim, 500); txt(g, val, x + W * .008, y + H * .09, fs * .95, col || k.ink, 600, MONO); };
  const cw = (R2 - L - W * .02) / 3;
  box(L + W * .01, H * .14, cw - W * .01, 'номер', pm.serial || 'без номера', pm.serial ? k.ink : ST_COL.warn); box(L + W * .01 + cw, H * .14, cw - W * .01, 'роль', pm.role); box(L + W * .01 + 2 * cw, H * .14, cw - W * .01, 'собрано', pm.made.split(',')[0]);
  box(L + W * .01, H * .3, cw - W * .01, 'редакция', it ? 'ред. ' + it.rev : '—'); box(L + W * .01 + cw, H * .3, cw - W * .01, 'проба', it && it.proof ? (it.proof.ok ? '125% выдержал' : 'брак') : '—', it && it.proof && !it.proof.ok ? ST_COL.fail : null); box(L + W * .01 + 2 * cw, H * .3, cw - W * .01, 'клеймо', it && it.stamp || '—');
  // the parts as a table: socket, part, material and grade, mass
  let y = H * .5; txt(g, 'узлы', L + W * .01, y, fs * .8, k.dim, 600); y += H * .06;
  for (const p of [w.housing, ...Object.values(w.parts)].slice(0, 7)) { const sock = p === w.housing ? 'рама' : SOCK[p.sock] ? SOCK[p.sock].name.replace('гнездо ', '') : ''; g.fillStyle = SLOT_COL[p === w.housing ? 'housing' : p.sock] || '#8fa0ad'; g.fillRect(L + W * .01, y - H * .015, W * .008, H * .03);
    txt(g, sock, L + W * .025, y, fs * .75, k.dim, 500); txt(g, p.name, L + W * .15, y, fs * .75, k.ink, 500); txt(g, p.std ? 'стандарт Q500' : `${lc(MATS[p.mat].name)} Q${p.q}`, L + W * .55, y, fs * .75, k.dim, 500, MONO); txt(g, fmt(p.kg, 2) + ' кг', R2 - W * .01, y, fs * .75, k.ink, 500, MONO, 'right'); y += H * .055; }
  reg(r, W, H, L, 0, R2, H, 'item', ['Паспорт: ' + (pm.serial || 'без номера'), `${pm.role} · рама ${pm.frame} · ${pm.made}`]);
}
function drawItem(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand']; g.fillStyle = k.bg; g.fillRect(0, 0, W, H);
  if (!w.housing) { const L = W * .06; g.strokeStyle = '#3d4853'; g.setLineDash([H * .03, H * .02]); g.lineWidth = H * .008; g.strokeRect(W * .2, H * .3, W * .6, H * .3); g.setLineDash([]); txt(g, 'тиски пусты: рама со стойки, модель со стенда или своя сборка', W * .5, H * .78, H * .05, k.dim, 500, FONT, 'center'); reg(r, W, H, L, 0, W - L, H, 'item', ['Экран «Изделие»', 'покажет оружие, когда в тисках будет рама']); }
  else { const pg = MFD.page[MFD.curKey || 'item']; if (pg === 'ballistics') pageBallistics(g, W, H, r); else if (pg === 'schema') { g.save(); g.translate(W * .07, H * .06); drawSchema(g, W * .86, H * .9); g.restore(); reg(r, W, H, W * .06, 0, W * .94, H, 'item', ['Схема сбоку', 'гнёзда, детали, кабели, центр тяжести']); } else if (pg === 'passport') pagePassport(g, W, H, r); else pageOverview(g, W, H, r); }
  softLabels(g, W, H, MFD.curKey || 'item', 'L', W * .05);
}
// ---- the chains screen's other pages: the power bus with the capacitor's charge, heat under fire, the torque of every screw
function pageEnergy(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], c = compute(w), fs = H * .05 * (MFD.k || 1), L = W * .1; txt(g, 'ЭНЕРГИЯ', L, H * .07, fs * 1.1, k.ink, 700);
  const B = w.parts.barrel, cons = w.parts.muzzle && w.parts.muzzle.type === 'coil' ? w.parts.muzzle : B, pf = cons && powerFrom(w, cons), cell = w.parts.power, cap = w.parts.cap;
  if (!c.mode || c.mode === 'kin') { txt(g, c.mode ? 'кинетике питание не нужно: энергию даёт патрон' : 'нет ствола', W * .55, H * .5, fs * .9, k.dim, 500, FONT, 'center'); reg(r, W, H, L, 0, W, H, 'page', ['Энергия', 'питание не нужно']); return; }
  // the bus: cell → (capacitor) → consumer, a block each with its power or energy, the links lit if wired
  const blocks = [[cell, cell ? fmtP(STD[cell.std].rate) : 'нет ячейки', '#e0644a'], ...(cap ? [[cap, fmtE(capEnergy(cap, 'hand')), '#e0644a']] : []), [cons, c.mode === 'beam' ? fmtP(c.st.rated || 0) : c.mode === 'rail' ? fmtE(c.st.energy || 0) : '', '#8fd3e0']];
  const bw = (W - L * 1.3) / blocks.length;
  blocks.forEach(([p, val, col], i) => { const x = L + i * bw, y = H * .17; g.strokeStyle = p ? col : '#3d4853'; g.lineWidth = 2; g.strokeRect(x + W * .01, y, bw - W * .05, H * .18); txt(g, p ? shortOf(p) : '—', x + W * .02, y + H * .05, fs * .8, k.ink, 600); txt(g, val, x + W * .02, y + H * .12, fs * .75, k.dim, 500, MONO);
    if (i) { const on = linked(w, blocks[i - 1][0], p); g.strokeStyle = on ? col : '#3d4853'; g.setLineDash(on ? [] : [5, 4]); g.beginPath(); g.moveTo(x - W * .04 + W * .01, y + H * .09); g.lineTo(x + W * .01, y + H * .09); g.stroke(); g.setLineDash([]); } });
  // the capacitor's charge, 1 − e^(−t/τ), with the charge time marked; or the beam's draw against the cell's limit
  const px = L, py = H * .45, pw = W * .82, ph = H * .38; grid(g, px, py, pw, ph, pw / 8, 'rgba(110,160,190,.07)'); g.strokeStyle = '#3d4853'; g.strokeRect(px, py, pw, ph);
  if (c.mode === 'rail' || (c.mode === 'hyb' && cap)) { const T5 = Math.max(.5, (c.st.charge || 1) * 1.6), tau = (c.st.charge || 1) / 3; g.strokeStyle = '#e0644a'; g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60 * T5, q = 1 - Math.exp(-t / tau); const X = px + i / 60 * pw, Y = py + ph - q * ph; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke();
    const xc = px + (c.st.charge || 0) / T5 * pw; g.strokeStyle = k.acc; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(xc, py); g.lineTo(xc, py + ph); g.stroke(); g.setLineDash([]); txt(g, `заряд ${fmt(c.st.charge || 0, 2)} с`, xc + W * .01, py + H * .05, fs * .75, k.acc, 600, MONO); txt(g, 'время, с', px + pw, py + ph + H * .05, fs * .7, k.dim, 500, FONT, 'right'); }
  else { const lim = cell ? STD[cell.std].rate : 0, want = c.st.rated || 0, mx = Math.max(lim, want) * 1.2 || 1; [['ячейка отдаёт', lim, '#e0644a'], ['эмиттер берёт', want, '#8fd3e0'], ['в снаряд', c.st.beam || 0, '#7fc89a']].forEach(([lab, val, col], i) => { const y = py + H * .07 + i * H * .11; g.fillStyle = '#22303c'; g.fillRect(px + W * .25, y - H * .03, pw * .7, H * .06); g.fillStyle = col; g.fillRect(px + W * .25, y - H * .03, pw * .7 * val / mx, H * .06); txt(g, lab, px + W * .01, y, fs * .75, k.dim, 500); txt(g, fmtP(val), px + pw - W * .01, y, fs * .72, k.ink, 600, MONO, 'right'); }); }
  reg(r, W, H, L, 0, W, H, 'page', ['Энергия', c.chains.power ? c.chains.power.text : '']);
}
function pageHeat(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], c = compute(w), fs = H * .05 * (MFD.k || 1), L = W * .1; txt(g, 'ТЕПЛО · непрерывный огонь', L, H * .07, fs * 1.1, k.ink, 700);
  if (!c.mode) { txt(g, 'нет ствола', W * .55, H * .5, fs, k.dim, 500, FONT, 'center'); return; }
  const px = L, py = H * .16, pw = W * .82, ph = H * .6, T = 12; grid(g, px, py, pw, ph, pw / 12, 'rgba(110,160,190,.07)'); g.strokeStyle = '#3d4853'; g.strokeRect(px, py, pw, ph);
  // heat as a share of the limit: beam from its own numbers; a gun warms by its rate, sheds through its cooler
  const st = c.st, rise = c.mode === 'beam' ? (st.heatKw - st.diss) / (st.hcap || 1) : (st.rate || 0) / 6000 - (w.parts.cool ? .04 : .015), cut = (st.cut || 0) / 100;
  g.strokeStyle = ST_COL.fail; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(px, py); g.lineTo(px + pw, py); g.stroke(); txt(g, 'перегрев', px + pw - W * .01, py + H * .04, fs * .7, ST_COL.fail, 600, FONT, 'right');
  if (cut) { const yc = py + ph - cut * ph; g.strokeStyle = '#f2c14e'; g.beginPath(); g.moveTo(px, yc); g.lineTo(px + pw, yc); g.stroke(); txt(g, `отсечка ${st.cut}%`, px + W * .01, yc - H * .035, fs * .7, '#f2c14e', 600); } g.setLineDash([]);
  g.strokeStyle = '#e0644a'; g.lineWidth = 2.4; g.beginPath(); let h = 0, over = null;
  for (let i = 0; i <= 120; i++) { const t = i / 120 * T; if (i) h = clamp(h + rise * T / 120, 0, 1); if (cut && h >= cut) h = cut; if (h >= 1 && over == null) over = t; const X = px + t / T * pw, Y = py + ph - h * ph; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke();
  for (let s = 0; s <= T; s += 2) txt(g, s + ' с', px + s / T * pw, py + ph + H * .045, fs * .7, k.dim, 500, FONT, 'center');
  txt(g, over != null ? `перегрев через ${fmt(over, 1)} с` : cut ? 'отсечка держит ниже перегрева' : 'не перегреется', L, H * .92, fs * .8, over != null ? ST_COL.warn : ST_COL.ok, 600);
  reg(r, W, H, L, 0, W, H, 'page', ['Тепло', c.chains.heat ? c.chains.heat.text : '']);
}
function pageTorque(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], fs = H * .05 * (MFD.k || 1), L = W * .1; txt(g, 'КРЕПЁЖ · момент винтов', L, H * .07, fs * 1.1, k.ink, 700);
  const parts = Object.values(w.parts).filter(p => p.screws.length), n = parts.reduce((a, p) => a + p.screws.length, 0);
  if (!n) { txt(g, 'винтов нет: стандарт на защёлке', W * .55, H * .5, fs * .9, k.dim, 500, FONT, 'center'); return; }
  const px = L, py = H * .15, pw = W * .84, ph = H * .62, bw = pw / n; let i = 0;
  // the green zone as a band across all screws, each screw a bar of its torque, the parts marked underneath
  const Y = t => py + ph - t / 1.2 * ph; g.fillStyle = 'rgba(127,200,154,.14)'; g.fillRect(px, Y(.96), pw, Y(.78) - Y(.96)); g.strokeStyle = 'rgba(224,100,74,.6)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(px, Y(1.04)); g.lineTo(px + pw, Y(1.04)); g.stroke(); g.setLineDash([]);
  for (const p of parts) { const x0 = px + i * bw; p.screws.forEach(s => { const x = px + i * bw, col = { ok: ST_COL.ok, loose: ST_COL.warn, out: '#56626e', strip: ST_COL.fail }[s.state]; g.fillStyle = col; g.fillRect(x + bw * .2, Y(s.t), bw * .6, py + ph - Y(s.t)); i++; });
    txt(g, shortOf(p), (x0 + px + i * bw) / 2, py + ph + H * .05, fs * .7, k.dim, 500, FONT, 'center'); g.strokeStyle = '#3d4853'; g.beginPath(); g.moveTo(px + i * bw, py); g.lineTo(px + i * bw, py + ph); g.stroke(); }
  txt(g, 'зелёная зона 78–96%', L, H * .92, fs * .75, ST_COL.ok, 600); txt(g, 'срыв 104%', W * .92, H * .92, fs * .75, ST_COL.fail, 600, FONT, 'right');
  reg(r, W, H, L, 0, W, H, 'page', ['Крепёж', parts.map(p => shortOf(p) + ' ' + p.screws.map(s => Math.round(s.t * 100) + '%').join('/')).join(' · ')]);
}
function drawChains(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H); const pg = MFD.page[MFD.curKey || 'chains'];
  g.save(); g.translate(W * .1, 0); const W2 = W * .9;
  if (pg === 'energy') pageEnergy(g, W2, H, r); else if (pg === 'heat') pageHeat(g, W2, H, r); else if (pg === 'torque') pageTorque(g, W2, H, r); else pageChains(g, W2, H, r);
  g.restore(); for (const q of r) { q.x0 = .1 + q.x0 * .9; q.x1 = .1 + q.x1 * .9; } softLabels(g, W, H, MFD.curKey || 'chains', 'L', W * .09);
}
// the bezel and its soft-keys: a frame around the glass, four keys down the left side, each a pick that turns the page
function bezel(key, parent, cx, cy, cz, w, h, side) {
  const B = BM[BENCH.tier] || BM.center, u = Math.max(1, h / .42); rbox(w + .07 * u, h + .06 * u, .02 * u, B.dark, cx, cy, cz - .012 * u, parent, { r: .01 * u, seam: false });
  PAGES[key].forEach(([id, label], i) => { const y = cy + h / 2 - h * (.2 + i * .2), x = side === 'L' ? cx - w / 2 - .022 : cx + w / 2 + .022;
    const x2 = side === 'L' ? cx - w / 2 - .022 * u : cx + w / 2 + .022 * u, b = rbox(.024 * u, .03 * u, .012 * u, B.trim, x2, y, cz - .002 * u, parent, { r: .004 * u, seam: false }); b.userData.osb = key + ':' + id; bpick(b, 'osb:' + key + ':' + id, 4);
    const led = new T.Mesh(new T.BoxGeometry(.004 * u, .016 * u, .002 * u), new T.MeshBasicMaterial({ color: 0x2a3642 })); led.position.set(x2 + (side === 'L' ? -.008 : .008) * u, y, cz + .005 * u); parent.add(led); (MFD.leds = MFD.leds || []).push([key, id, led]); });
}
// ---- the apron's mechanics: a lit push button under each pictogram, and for a logic board a rotary mode selector with three
// detents, a slide for the cut-off and a toggle for the auto-release; with no board a blank cover plate. Each answers a click
// and moves: the button sinks, the knob turns to its detent, the slide runs, the lever flips.
function buildMechanics(ap = BENCH.apron, sc = 'hand') {
  MFD.mechs = MFD.mechs || {}; const B = BM[BENCH.tier] || BM.center, W = 1.36, w = S.wpn[sc], old = MFD.mechs[sc]; if (old) { for (const o of old.all) { bunpick(o); if (o.parent) o.parent.remove(o); } }
  const all = [], capM = std({ color: 0x2b333c, roughness: .4, metalness: .6 }), ringOff = new T.MeshBasicMaterial({ color: 0x2a3642 }), ringOn = new T.MeshBasicMaterial({ color: 0x8fd3e0 });
  const M3 = { btn: {}, ring: {}, ringOn, ringOff, all };
  const items = MFD_BTNS.map(b => b[0]);
  items.forEach((id, i) => { const x = -W / 2 + (i + .5) * (W * .62 / items.length) + .01, y = -.085;
    const base = cyl(.024, .008, B.trim, x, y, .024, 'z', ap, 20); const cap = cyl(.019, .012, capM, x, y, .032, 'z', ap, 20); const ring = new T.Mesh(new T.TorusGeometry(.021, .0018, 6, 24), ringOff); ring.position.set(x, y, .03); ap.add(ring);
    bpick(cap, 'btn3d:' + id, 4); cap.userData.sc = sc; M3.btn[id] = cap; M3.ring[id] = ring; all.push(base, cap, ring); });
  // the logic board's controls on the right third
  const lx = W * .5 - W * .19;
  const knob = new T.Group(); knob.position.set(lx - .1, -.085, .03); ap.add(knob); cyl(.026, .016, capM, 0, 0, 0, 'z', knob, 24); box(.004, .02, .006, M.yellow, 0, .01, .009, knob, false); bpick(knob, 'btn3d:l:mode', 4); all.push(knob); M3.knob = knob;
  for (let j = 0; j < 3; j++) { const a = -.6 + j * .6, d = box(.003, .003, .002, B.glow, lx - .1 + Math.sin(a) * .034, -.085 + Math.cos(a) * .034, .025, ap, false); all.push(d); }
  const track = box(.1, .008, .006, B.dark, lx + .04, -.085, .024, ap, false), slide = box(.014, .022, .012, capM, lx, -.085, .03, ap); bpick(slide, 'btn3d:l:cut', 4); bpick(track, 'btn3d:l:cut', 3); all.push(track, slide); M3.slide = slide; M3.track = lx + .04;
  const lever = new T.Group(); lever.position.set(lx + .15, -.085, .026); ap.add(lever); cyl(.008, .008, B.trim, 0, 0, 0, 'z', lever, 12); const arm = cyl(.0035, .03, M.plate, 0, .012, .008, 'y', lever, 8); arm.rotation.x = .5; bpick(lever, 'btn3d:l:auto', 4); all.push(lever); M3.lever = lever;
  const cover = box(.42, .06, .004, B.dark, lx + .02, -.085, .026, ap, false); all.push(cover); M3.cover = cover;
  M3.sc = sc; MFD.mechs[sc] = M3; mechSync();
}
// the mechanics follow the state: lamps of the buttons that act now, the knob on its detent, the slide at the cut-off, the lever
// which buttons act now: their rings light, their pictograms are drawn bright
function mechLive(w) { const R = revertPlan(w.scale); return { off: !!w.housing, xp: !!w.housing, model: !!w.housing && Object.keys(w.parts).length > 0, all: !!w.housing, undo: !!R && !(w.item && w.item.sig === signature(w)), ex: BENCH.tier === 'center', exit: true }; }
function mechSync() { for (const sc in MFD.mechs || {}) mechSyncOne(MFD.mechs[sc]); }
function mechSyncOne(M3) {
  const w = S.wpn[M3.sc], L = !!w.parts.logic, live = mechLive(w);
  for (const id in M3.ring) { M3.ring[id].material = live[id] ? (MFD.hot === id || (id === 'xp' && LOOK.explode) ? M3.ringOn : M3.ringOn) : M3.ringOff; M3.ring[id].visible = live[id]; }
  M3.knob.visible = M3.slide.visible = M3.lever.visible = L; M3.cover.visible = !L;
  if (L) { M3.knob.rotation.z = .6 - w.logic.mode * .6; M3.slide.position.x = M3.track - .045 + .09 * (w.logic.cut / 95); M3.lever.rotation.z = w.logic.auto ? -.6 : .6; }
}
function mechPress(id) {
  const M3 = MFD.mechs && MFD.mechs[S.mode || 'hand'], cap = M3 && M3.btn[id]; if (cap) { cap.position.z -= .004; after(.12, () => { cap.position.z += .004; }); }
  sfx(id.startsWith('l:') ? 'detent' : 'click'); const w = S.wpn[S.mode || 'hand'];
  if (id === 'off') takeOff(); else if (id === 'xp') toggleExplode(); else if (id === 'model') stripModel(); else if (id === 'all') stripModel(true); else if (id === 'undo') revertBuild(); else if (id === 'ex') showExample(!S.example); else if (id === 'exit') exitBench();
  else if (id === 'l:mode' && w.parts.logic) setLogic('mode', (w.logic.mode + 1) % 3); else if (id === 'l:cut' && w.parts.logic) setLogic('cut', [0, 60, 80, 95][([0, 60, 80, 95].indexOf(w.logic.cut) + 1) % 4]); else if (id === 'l:auto' && w.parts.logic) setLogic('auto', !w.logic.auto);
  mechSync(); mark('bench');
}
function osbPress(key, id) { MFD.page[key] = id; sfx('click'); tap && tap(); for (const [k2, id2, led] of MFD.leds || []) led.material.color.setHex(MFD.page[k2] === id2 ? 0x8fd3e0 : 0x2a3642); mark('bench'); }
function buildMfds() {
  for (const m of MFD.list) { bunpick(m.board); if (m.board.parent) m.board.parent.remove(m.board); const i = boards.indexOf(m.board); if (i >= 0) boards.splice(i, 1); } MFD.list = []; MFD.by = {};
  const top = RACK.y0 + RACK_ROWS.length * RACK.rise, h = 2.0 - top, pz = BENCH.pegZ;
  MFD.leds = []; mfdMake('chains', BENCH.rack, .6, .42, 1100, drawChains, new T.Vector3(-.11, top + h * .5, pz + .022), null, .055 * .75, 'hand', 'chains', 1.12); bezel('chains', BENCH.rack, -.11, top + h * .5, pz + .022, .6, .42, 'L');
  mfdMake('item', BENCH.backdrop, 1.5, .5, 900, drawItem, new T.Vector3(-6.05, SB.y + .88, BENCH.Z0 + .02), null, .055 * .75); bezel('item', BENCH.backdrop, -6.05, SB.y + .88, BENCH.Z0 + .02, 1.5, .5, 'L');   // v4.3: on the backdrop, which stands 40 cm further back
  // the cradle's screens on its backdrop and its control desk at the rack's left end (v4.3)
  if (typeof CRB !== 'undefined' && CRB.backdrop) {
    mfdMake('itemS', CRB.backdrop, 3.0, 1.0, 400, drawItem, new T.Vector3(CR.x - 1.3, 2.62, -2.99), null, .055 * .75, 'ship', 'itemS', 1.6); bezel('itemS', CRB.backdrop, CR.x - 1.3, 2.62, -2.99, 3.0, 1.0, 'L');
    mfdMake('chainsS', CRB.backdrop, 1.6, 1.12, 420, drawChains, new T.Vector3(CR.x + 2.45, 2.62, -2.99), null, .055 * .75, 'ship', 'chainsS'); bezel('chainsS', CRB.backdrop, CR.x + 2.45, 2.62, -2.99, 1.6, 1.12, 'L');
    if (!CRB.desk) { const d = new T.Group(); d.position.set(RACK_S.x - RACK_S.w / 2 - .85, 0, RACK_S.z + .55); d.rotation.y = .35; CRB.g.add(d); const B = BM[BENCH.tier] || BM.center; rbox(1.46, .95, .5, B.panel, 0, .475, 0, d, { glow: true });
      const top = new T.Group(); top.position.set(0, 1.02, .05); top.rotation.x = -.55; d.add(top); rbox(1.46, .38, .05, B.dark, 0, 0, -.03, top, { r: .01, seam: false }); CRB.desk = top; }
    mfdMake('controlsS', CRB.desk, 1.36, .15, 1100, drawControls, new T.Vector3(0, .07, .0215), null, .16, 'ship', 'controlsS'); buildMechanics(CRB.desk, 'ship');
  }
  osbPress('item', MFD.page.item); osbPress('chains', MFD.page.chains); if (MFD.by.itemS) { osbPress('itemS', MFD.page.itemS); osbPress('chainsS', MFD.page.chainsS); } buildMechanics();
  mfdMake('standHead', BENCH.stand, 1.3, .12, 1000, drawStandHead, new T.Vector3(0, 2.2, -.33), null, .2 * .85);
  mfdMake('log', BENCH.stand, .9, .26, 1000, drawLog, new T.Vector3(.1, .68, .131), null, .075);
  mfdMake('rackStock', BENCH.rack, .8, .26, 1000, drawRackStock, new T.Vector3(0, .76, .422), null, .064, 'hand', 'rackStock', 1.12);
  const ap = BENCH.apron; mfdMake('controls', ap, 1.36, .15, 1100, drawControls, new T.Vector3(0, .07, .0215), null, .16);   // the legend over the buttons below
}
function mfdDraw() { for (const m of MFD.list) m.board.userData.redraw(); }
// a press on a screen: the region under the cursor decides
function mfdPress(key, uv) {
  const q = mfdRegion(key, uv); if (!q) return; const [k, a] = q.id.split(':'), w = S.wpn[S.mode || 'hand'];
  if (k === 'btn') return mechPress(q.id.slice(4));
  if (k === 'chain') { hoverChain(HI.key === a ? null : a); say(q.words.join('. ')); }
  else if (k === 'btn') {
    sfx('click'); tap && tap();
    if (a === 'off') takeOff(); else if (a === 'xp') toggleExplode(); else if (a === 'model') stripModel(); else if (a === 'ex') showExample(!S.example); else if (a === 'exit') exitBench();
    else if (a === 'l') { const s = q.id.split(':')[2]; if (s === 'mode') setLogic('mode', (w.logic.mode + 1) % 3); if (s === 'cut') setLogic('cut', [0, 60, 80, 95][([0, 60, 80, 95].indexOf(w.logic.cut) + 1) % 4]); if (s === 'auto') setLogic('auto', !w.logic.auto); }
  }
  mark('bench');
}
// what the cursor says over a screen, and the chain row it lights while it rests there
function mfdHover(id, uv) {
  if (!id || !id.startsWith('mfd:')) { if (MFD.hot) { MFD.hot = null; mark('bench'); } if (HI.fromMfd) { HI.fromMfd = false; hoverChain(null); } return null; }
  const q = mfdRegion(id.slice(4), uv); const hot = q ? q.id.replace(/^btn:/, '') : null; if (hot !== MFD.hot) { MFD.hot = hot; mark('bench'); }
  if (q && q.id.startsWith('chain:')) { const ch = q.id.slice(6); if (HI.key !== ch) { hoverChain(ch); HI.fromMfd = true; mark('bench'); } } else if (HI.fromMfd) { HI.fromMfd = false; hoverChain(null); mark('bench'); }
  return q ? q.words : null;
}
buildMfds();
