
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
function mfdMake(key, parent, w, h, ppm, draw, pos, rot, minFont) {
  const b = board(w, h, ppm, (g, W, H) => { const r = []; draw(g, W, H, r); m.regions = r; }, parent); b.position.copy(pos); if (rot) b.rotation.copy(rot);
  const m = { key, board: b, w, h, regions: [], draw, minFont }; b.userData.mfd = key; MFD.list.push(m); MFD.by[key] = m; bpick(b, 'mfd:' + key, 3); return m;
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
function drawChains(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H);
  const w = S.wpn.hand, c = w.housing ? compute(w) : null, fs = H * .055;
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
function drawItem(g, W, H, r) {
  const k = mfdInk(), w = S.wpn.hand, fs = H * .055; g.fillStyle = k.bg; g.fillRect(0, 0, W, H);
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
const MFD_BTNS = [['off', 'снять', 'E'], ['xp', 'разнос', 'V'], ['model', 'разбор', ''], ['ex', 'пример', 'H'], ['exit', 'выйти', 'Q']];
function icon(g, id, x, y, s, col) {
  g.strokeStyle = col; g.fillStyle = col; g.lineWidth = s * .12; g.lineCap = 'round'; g.beginPath();
  if (id === 'off') { g.moveTo(x, y + s * .5); g.lineTo(x, y - s * .45); g.moveTo(x - s * .35, y - s * .1); g.lineTo(x, y - s * .45); g.lineTo(x + s * .35, y - s * .1); }
  else if (id === 'xp') { for (const [dx, dy] of [[-.45, -.3], [.45, -.3], [-.45, .3], [.45, .3]]) g.rect(x + dx * s - s * .14, y + dy * s - s * .14, s * .28, s * .28); }
  else if (id === 'model') { g.moveTo(x - s * .5, y - s * .2); g.lineTo(x + s * .5, y - s * .2); g.moveTo(x - s * .5, y + s * .2); g.lineTo(x + s * .1, y + s * .2); g.moveTo(x + s * .2, y + s * .05); g.lineTo(x + s * .45, y + s * .35); }
  else if (id === 'ex') { g.setLineDash([s * .12, s * .1]); g.rect(x - s * .45, y - s * .25, s * .9, s * .5); }
  else if (id === 'exit') { g.rect(x - s * .3, y - s * .45, s * .45, s * .9); g.moveTo(x + s * .05, y); g.lineTo(x + s * .55, y); g.moveTo(x + s * .35, y - s * .2); g.lineTo(x + s * .55, y); g.lineTo(x + s * .35, y + s * .2); }
  g.stroke(); g.setLineDash([]);
}
function drawControls(g, W, H, r) {
  const k = mfdInk(), w = S.wpn.hand; g.fillStyle = k.bg; g.fillRect(0, 0, W, H); const L = w.parts.logic;
  const items = MFD_BTNS.filter(b => b[0] !== 'model' || (BENCH.tier === 'center' && w.housing && Object.keys(w.parts).length)).filter(b => b[0] !== 'ex' || BENCH.tier === 'center');
  if (L) items.push(['l:mode', 'режим', ['один', 'очередь', 'авто'][w.logic.mode]], ['l:cut', 'отсечка', w.logic.cut ? w.logic.cut + '%' : 'выкл'], ['l:auto', 'автоспуск', w.logic.auto ? 'вкл' : 'выкл']);
  const bw = W / items.length, fs = H * .16;
  items.forEach(([id, label, key], i) => {
    const x = i * bw, cx = x + bw / 2, logic = id.startsWith('l:'), hot = MFD.hot === id, on = id === 'xp' && LOOK.explode;
    g.fillStyle = hot ? 'rgba(240,138,75,.22)' : '#121a22'; g.fillRect(x + W * .005, H * .1, bw - W * .01, H * .8);
    const col = on || hot ? '#F08A4B' : logic ? k.acc : k.ink;
    if (logic) { const s = id.slice(2); if (s === 'mode') for (let j = 0; j < 3; j++) { g.fillStyle = j <= w.logic.mode ? k.acc : '#33404c'; g.fillRect(cx - H * .25 + j * H * .18, H * .3, H * .13, H * .22); }
      else if (s === 'cut') { const f = w.logic.cut / 100; g.fillStyle = '#33404c'; g.fillRect(cx - H * .4, H * .36, H * .8, H * .1); g.fillStyle = f ? k.acc : '#33404c'; g.fillRect(cx - H * .4, H * .36, H * .8 * f, H * .1); }
      else { g.fillStyle = w.logic.auto ? k.acc : '#33404c'; g.fillRect(cx - H * .25, H * .3, H * .5, H * .22); g.fillStyle = k.bg; g.fillRect(w.logic.auto ? cx + H * .02 : cx - H * .22, H * .33, H * .2, H * .16); } }
    else icon(g, id, cx, H * .42, H * .36, col);
    txt(g, label + (key ? ' · ' + key : ''), cx, H * .78, fs, k.dim, 500, FONT, 'center');
    reg(r, W, H, x, 0, x + bw, H, 'btn:' + id, [label[0].toUpperCase() + label.slice(1) + (logic ? ': ' + key : key ? ` (${key})` : ''), logic ? 'плата управления: нажми, чтобы переключить' : 'нажми']);
  });
}
// ---- the stand's header: six places, each a tile in its role's colour; on the peg, in the hands, in the vise, at a glance
function drawStandHead(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H); const n = BENCH.standSlots.length, tw = W / n, fs = H * .2;
  BENCH.standSlots.forEach((s, i) => { const it = s.item || s.left, x = i * tw, where = s.item ? 'на стенде' : it ? it.where : 'пусто', col = it ? roleColor(it.role) : '#33404c';
    g.fillStyle = s.item ? col : 'rgba(255,255,255,.05)'; g.fillRect(x + tw * .06, H * .14, tw * .88, H * .42); if (!s.item && it) { g.strokeStyle = col; g.lineWidth = H * .04; g.strokeRect(x + tw * .06, H * .14, tw * .88, H * .42); }
    txt(g, it ? it.role : '—', x + tw / 2, H * .7, fs, k.ink, 600, FONT, 'center'); txt(g, where, x + tw / 2, H * .88, fs * .85, s.item ? k.dim : '#f2b45a', 500, FONT, 'center');
    reg(r, W, H, x, 0, x + tw, H, 'slot:' + i, [it ? it.name + ' · ' + it.role : 'Пустое место', s.item ? 'на стенде · нажми на модель: взять или в тиски' : it ? 'сейчас: ' + where : '']); });
}
// ---- the bench's log on the stand's base, bottom left: the last things done, a glyph each, the words small
const EV_ICON = { installed: ['+', '#8fd3e0'], screwed: ['◎', '#7fc89a'], cable: ['~', '#f2c14e'], took: ['↑', '#F08A4B'], strip: ['⇶', '#c9b36a'], measured: ['◉', '#7fc89a'], shroud: ['▭', '#9bb85a'], tier: ['◆', '#b58ad6'], stamped: ['✦', '#2f8fd8'], proof: ['!', '#e0644a'] };
function drawLog(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H); const fs = H * .075, L = (S.events || []).slice(-6).reverse();
  txt(g, 'журнал верстака', W * .03, H * .09, fs, k.dim, 600);
  L.forEach((e, i) => { const y = H * .25 + i * H * .125, [ic, col] = EV_ICON[e.kind] || ['·', k.dim]; g.fillStyle = col; g.globalAlpha = 1 - i * .12; g.fillRect(W * .03, y - H * .05, H * .1, H * .1); g.globalAlpha = 1;
    txt(g, ic, W * .03 + H * .05, y, H * .085, k.bg, 700, FONT, 'center'); txt(g, e.text, W * .03 + H * .15, y, fs, k.dim, 500); });
  if (!L.length) txt(g, 'пока пусто', W * .03, H * .3, fs, '#56626e', 500);
  reg(r, W, H, 0, 0, W, H, 'log', ['Журнал верстака', L.length ? L.map(e => e.text).join(' · ') : 'что сделано у верстака']);
}
// ---- under the rack, bottom right: how many parts each row holds, on the rack and in the drawer, a bar per role
function drawRackStock(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H); const rows = BENCH.rows, n = rows.length, bw = W * .92 / n, fs = H * .08;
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
function buildMfds() {
  for (const m of MFD.list) { bunpick(m.board); if (m.board.parent) m.board.parent.remove(m.board); const i = boards.indexOf(m.board); if (i >= 0) boards.splice(i, 1); } MFD.list = []; MFD.by = {};
  const top = RACK.y0 + RACK_ROWS.length * RACK.rise, h = 2.0 - top, pz = BENCH.pegZ;
  mfdMake('chains', BENCH.rack, .6, .42, 1100, drawChains, new T.Vector3(-.13, top + h * .5, pz + .018), null, .055 * .75);
  mfdMake('item', BENCH.backdrop, 1.2, .4, 1000, drawItem, new T.Vector3(-6.05, SB.y + .93, -1.944), null, .055 * .78);
  mfdMake('standHead', BENCH.stand, 1.3, .12, 1000, drawStandHead, new T.Vector3(0, 2.2, -.33), null, .2 * .85);
  mfdMake('log', BENCH.stand, .9, .26, 1000, drawLog, new T.Vector3(.1, .68, .131), null, .075);
  mfdMake('rackStock', BENCH.rack, .8, .26, 1000, drawRackStock, new T.Vector3(0, .76, .422), null, .064);
  const ap = BENCH.apron; mfdMake('controls', ap, 1.36, .15, 1100, drawControls, new T.Vector3(0, .07, .0215), null, .16);
}
function mfdDraw() { for (const m of MFD.list) m.board.userData.redraw(); }
// a press on a screen: the region under the cursor decides
function mfdPress(key, uv) {
  const q = mfdRegion(key, uv); if (!q) return; const [k, a] = q.id.split(':'), w = S.wpn.hand;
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
