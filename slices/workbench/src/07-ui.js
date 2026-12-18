
// ---------- drawing the boards ----------
function txt(g, s, x, y, size, color = '#d9d4c8', weight = 500, font = FONT, align = 'left') { g.fillStyle = color; g.font = `${weight} ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); g.textAlign = 'left'; }
function panel(g, w, h, title, accent = '#f08a4b', sub) {
  g.fillStyle = '#0f151c'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a222c'; g.fillRect(0, 0, w, h * .13); g.fillStyle = accent; g.fillRect(0, 0, w * .012, h);
  txt(g, title, w * .03, h * .066, h * .075, '#ece7dc', 600); if (sub) txt(g, sub, w * .97, h * .066, h * .05, '#8fa0ad', 500, FONT, 'right');
}
function bar(g, x, y, w, h, p, col = '#f08a4b') { g.fillStyle = '#26303b'; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x, y, w * clamp(p, 0, 1), h); }
const GREEN = '#7fc89a', AMBER = '#f2b45a', GREY = '#7d8a96', RED = '#e0644a', INK = '#ece7dc';
// declared against measured, per mode: [key, label, format, better]
const CMP = {
  kin: [['vel', 'Скорость, м/с', v => fmt(v), 1], ['energy', 'Энергия', fmtE, 1], ['rate', 'Темп, выстр/мин', v => fmt(v), 1], ['spread', 'Кучность, см', v => fmt(v, 1), -1]],
  beam: [['beam', 'Луч', fmtP, 1], ['over', 'До перегрева, с', v => v === Infinity ? '∞' : fmt(v, 1), 1], ['spread', 'Пятно, см', v => fmt(v, 1), -1]],
  rail: [['energy', 'Энергия', fmtE, 1], ['vel', 'Скорость, м/с', v => fmt(v), 1], ['charge', 'Заряд, с', v => fmt(v, 2), -1], ['spread', 'Кучность, см', v => fmt(v, 1), -1]],
};
CMP.hyb = CMP.kin;
const cmpOk = (row, d, m) => m == null ? null : row[3] > 0 ? m >= d * .97 : m <= d * 1.03;
function drawMachine(g, w, h, id) {
  const m = machines[id], mc = MACHINES[id]; panel(g, w, h, mc.short.toUpperCase(), '#6db3c0', m && m.out.length ? `лоток: ${m.out.length}` : '');
  if (!m) return; const L = h * .16;
  if (m.job) { txt(g, m.job.name, w * .05, h * .32, L * .55, INK, 600); txt(g, `${MATS[m.job.mat].name} Q${m.job.q}`, w * .05, h * .52, L * .5, '#b9c2ca'); bar(g, w * .05, h * .66, w * .9, h * .1, m.job.t / m.job.dur, AMBER); txt(g, `ещё ${Math.ceil(m.job.dur - m.job.t)} с`, w * .95, h * .86, L * .45, AMBER, 500, MONO, 'right'); }
  else if (m.out.length) { txt(g, 'Готово', w * .05, h * .34, L * .7, GREEN, 600); txt(g, 'забери с лотка', w * .05, h * .56, L * .5, '#b9c2ca'); }
  else { txt(g, mc.scale === 'ship' && !shipOpen() ? 'Урок 8' : 'Свободен', w * .05, h * .34, L * .7, GREY, 600); txt(g, mc.makes.map(t => lc(TYPES[t].name)).join(', '), w * .05, h * .56, L * .4, '#8fa0ad'); txt(g, 'материал в руке → нажми', w * .05, h * .76, L * .4, '#8fa0ad'); }
}
function drawRangeTablo(g, w, h) {
  const it = handWeapon() || (S.range && S.range.item), R = it && rangeFor(it);
  panel(g, w, h, 'СТЕНД · ' + (it ? `${it.name} №${it.no}` : 'возьми оружие в руки и встань на рубеж'), '#f2c14e', it ? (it.measured ? 'ИСПЫТАНИЕ ПРОЙДЕНО' : 'идёт испытание') : '');
  if (!it) { txt(g, 'Кинетика: 5 выстрелов, из них 3 в плиту 25 м.', w * .04, h * .3, h * .06); txt(g, 'Лазер: 4 секунды луча. Рельсы: 3 выстрела, хотя бы один полным зарядом.', w * .04, h * .42, h * .06); txt(g, 'Сталь 40 мм справа: пробитие. Свидетель за ней покажет дыру.', w * .04, h * .54, h * .06); return; }
  const m = it.measured, L = h * .1, md = it.mode; let y = h * .24;
  const row = (k, a, b, col = INK) => { txt(g, k, w * .04, y, L * .55, '#b9c2ca'); txt(g, a, w * .38, y, L * .6, col, 600, MONO, 'right'); if (b) txt(g, b, w * .41, y, L * .45, GREY); y += L; };
  if (md === 'kin' || md === 'hyb') { row('Выстрелов', String(R.shots), it.mag ? `в магазине ${it.ammo}/${it.mag}` : ''); row('Хронограф', R.vels.length ? fmt(R.vels[R.vels.length - 1]) : '—', 'м/с'); row('Плиты 10 / 25 / 50 м', `${R.hits.p10} / ${R.hits.p25} / ${R.hits.p50}`); row('Сталь 40 мм', R.pierced ? `пробита ×${R.pierced}` : 'цела'); row('Последний', R.last || '—'); }
  if (md === 'beam') { row('Луч всего', fmt(R.beam, 1), 'с'); row('Нагрев', Math.round(R.heat * 100) + '%', R.over > 0 ? 'остывает' : '', R.heat > .8 ? RED : INK); row('Непрерывно', fmt(R.contT, 1), 'с'); row('Перегрев от холодного', R.heatMeas ? fmt(R.heatMeas, 1) : '—', 'с'); row('Последний', R.last || '—'); }
  if (md === 'rail') { const c = S.trig && S.trig.kind === 'charge' ? S.trig.c : 0; row('Заряд', Math.round(c * 100) + '%', c >= .98 ? 'ПОЛНЫЙ' : '', c >= .98 ? '#7fd0ff' : INK); row('Выстрелов / полных', `${R.shots} / ${R.full}`, `кассета ${it.ammo}/${it.mag}`); row('Хронограф', R.vels.length ? fmt(R.vels[R.vels.length - 1]) : '—', 'м/с'); row('Сталь 40 мм', R.pierced ? `пробита ×${R.pierced}` : 'цела'); row('Последний', R.last || '—'); }
  const cx = w * .58, cy = h * .58, r = h * .3; g.strokeStyle = '#3c4753'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke();
  txt(g, 'плита 25 м, Ø40 см', cx, cy + r + h * .06, h * .045, GREY, 500, FONT, 'center');
  for (const p of R.pts25) { g.fillStyle = AMBER; g.beginPath(); g.arc(cx + p[0] / 20 * r, cy - p[1] / 20 * r, h * .014, 0, 7); g.fill(); }
  let y2 = h * .24; txt(g, 'заявлено', w * .86, h * .17, h * .04, GREY, 500, FONT, 'right'); txt(g, 'измерено', w * .97, h * .17, h * .04, GREY, 500, FONT, 'right');
  for (const row of CMP[md]) { const dv = it.declared[row[0]], mv = m && m[row[0]], ok = cmpOk(row, dv, mv); txt(g, row[1], w * .69, y2, h * .04, '#b9c2ca'); txt(g, dv == null ? '—' : row[2](dv), w * .86, y2, h * .043, INK, 500, MONO, 'right'); txt(g, mv == null ? '—' : row[2](mv), w * .97, y2, h * .043, ok == null ? GREY : ok ? GREEN : AMBER, 600, MONO, 'right'); y2 += h * .075; }
  const need = md === 'beam' ? `нужно: 4 с луча (${fmt(Math.min(R.beam, 4), 1)}/4)` : md === 'rail' ? `нужно: 3 выстрела (${Math.min(R.shots, 3)}/3), один полным зарядом (${Math.min(R.full, 1)}/1)` : `нужно: 5 выстрелов (${Math.min(R.shots, 5)}/5), 3 в плиту 25 м (${Math.min(R.hits.p25, 3)}/3)`;
  g.fillStyle = m ? '#24402f' : '#1a222c'; g.fillRect(w * .02, h * .88, w * .96, h * .1); txt(g, m ? 'Замеры в паспорте. Дальше: камера пробы у левой стены.' : need, w * .5, h * .93, h * .05, m ? GREEN : AMBER, 600, FONT, 'center');
}
function drawShipTablo(g, w, h) {
  const it = S.wpn.ship.item, R = S.ship && S.ship.item === it ? S.ship : null;
  panel(g, w, h, 'СТВОР · ' + (it ? `${it.name} №${it.no}` : 'на стапеле нет принятого орудия'), '#6db3c0', R ? R.phase : '');
  if (!it) { txt(g, 'Собери орудие на стапеле и нажми «Принять орудие».', w * .04, h * .3, h * .055); txt(g, 'Пульт ниже: испытание у створа, проба 125%,', w * .04, h * .4, h * .055); txt(g, 'клеймо и упаковка в модуль стандарта.', w * .04, h * .5, h * .055); return; }
  const m = it.measured; let y = h * .24;
  txt(g, 'заявлено', w * .5, h * .17, h * .04, GREY, 500, FONT, 'right'); txt(g, 'измерено', w * .64, h * .17, h * .04, GREY, 500, FONT, 'right');
  for (const row of CMP[it.mode]) { const dv = it.declared[row[0]], mv = m && m[row[0]], ok = cmpOk(row, dv, mv); txt(g, row[1], w * .03, y, h * .045, '#b9c2ca'); txt(g, dv == null ? '—' : row[2](dv), w * .5, y, h * .05, INK, 500, MONO, 'right'); txt(g, mv == null ? '—' : row[2](mv), w * .64, y, h * .05, ok == null ? GREY : ok ? GREEN : AMBER, 600, MONO, 'right'); y += h * .085; }
  if (R && R.charging) bar(g, w * .03, h * .7, w * .61, h * .05, (S.clock - R.charging.t0) / R.charging.dur, '#7fd0ff');
  [['Испытание', !!m], ['Проба 125%', it.proof ? (it.proof.ok ? 'ok' : 'брак') : null], ['Клеймо', it.stamp]].forEach(([k, ok], i) => { const x = w * .03 + i * w * .21; txt(g, (ok === 'брак' ? '✕ ' : ok ? '✓ ' : '○ ') + k, x, h * .85, h * .05, ok === 'брак' ? RED : ok ? GREEN : GREY, 600); });
  const cx = w * .83, cy = h * .52, r = h * .3; g.strokeStyle = '#3c4753'; g.lineWidth = 3; g.strokeRect(cx - r * 1.3, cy - r * .7, r * 2.6, r * 1.4); g.beginPath(); g.arc(cx, cy, r * .5, 0, 7); g.stroke();
  txt(g, 'остов «Борей», 320 м · круг 1 м', cx, cy + r * .9, h * .04, GREY, 500, FONT, 'center');
  if (R && R.pts) for (const p of R.pts) { g.fillStyle = it.mode === 'rail' ? '#7fd0ff' : AMBER; g.beginPath(); g.arc(cx + p[0] / 100 * r, cy - p[1] / 100 * r, h * .016, 0, 7); g.fill(); }
}
function lifeOf(it) { const s = it.declared; return it.mode === 'rail' ? [s.railLife, 'выстрелов рельс'] : it.mode === 'beam' ? [null, ''] : [s.life, 'выстрелов']; }
function drawPassport(g, x, y, w, h, it) {
  g.fillStyle = it.broken ? '#e3d3cc' : '#ebe5d6'; g.fillRect(x, y, w, h); g.strokeStyle = '#b9ae96'; g.lineWidth = 2; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
  const dk = '#262320', L = h * .07; txt(g, 'ПАСПОРТ ВЕЩИ' + (it.rev > 1 ? ` · РЕД. ${it.rev}` : ''), x + w * .05, y + L * .9, L * .45, '#7a6f5c', 600);
  const pm = passportMeta(it); txt(g, `${it.name} №${it.no}`, x + w * .05, y + L * 1.8, L * .62, dk, 700); txt(g, `${pm.role} · ${pm.serial || 'БЕЗ НОМЕРА'} · ${it.tier === 'frontier' ? 'фронтир' : 'центр'}`, x + w * .05, y + L * 2.6, L * .45, pm.serial ? '#5c5446' : '#a5601c', pm.serial ? 500 : 700);
  const sx = x + w * .84, sy = y + L * 1.8; g.save(); g.translate(sx, sy); g.rotate(-.2);
  if (it.stamp) { g.strokeStyle = '#2f5ea8'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, L * 1.1, 0, 7); g.stroke(); txt(g, 'СТ-К', 0, -L * .3, L * .5, '#2f5ea8', 700, FONT, 'center'); txt(g, pad(it.no), 0, L * .35, L * .45, '#2f5ea8', 600, MONO, 'center'); }
  else if (it.broken) { g.strokeStyle = '#b03a2a'; g.lineWidth = 4; g.strokeRect(-L * 1.3, -L * .5, L * 2.6, L); txt(g, 'БРАК', 0, 0, L * .6, '#b03a2a', 700, FONT, 'center'); }
  else txt(g, 'без клейма', 0, 0, L * .45, '#8a8170', 600, FONT, 'center');
  g.restore();
  let yy = y + L * 3.6; txt(g, 'заявлено', x + w * .7, yy, L * .4, '#7a6f5c', 600, FONT, 'right'); txt(g, 'измерено', x + w * .95, yy, L * .4, '#7a6f5c', 600, FONT, 'right'); yy += L * .8;
  for (const row of CMP[it.mode]) {
    const dv = it.declared[row[0]], mv = it.measured && it.measured[row[0]], ok = cmpOk(row, dv, mv);
    txt(g, row[1], x + w * .05, yy, L * .45, dk); txt(g, dv == null ? '—' : row[2](dv), x + w * .7, yy, L * .46, dk, 500, MONO, 'right');
    txt(g, mv == null ? '—' : row[2](mv), x + w * .95, yy, L * .46, ok == null ? '#8a8170' : ok ? '#2e7a4a' : '#a5601c', 600, MONO, 'right'); yy += L * .72;
  }
  yy += L * .2; g.fillStyle = '#c9bea6'; g.fillRect(x + w * .05, yy - L * .4, w * .9, 1.5);
  txt(g, 'Проба: ' + (it.proof ? (it.proof.ok ? '125% · выдержал' : 'брак, ' + it.proof.why) : '—'), x + w * .05, yy, L * .43, it.proof && !it.proof.ok ? '#b03a2a' : dk); yy += L * .65;
  const [life, unit] = lifeOf(it); txt(g, life ? `Износ: ${Math.round(it.wear)} из ${life} ${unit} · только от событий` : `Износ: ${Math.round(it.wear)} условных единиц луча · только от событий`, x + w * .05, yy, L * .4, dk); yy += L * .65;
  txt(g, `Узлов ${it.parts.length}: ${it.parts.slice(1, 4).map(s => s.split(',')[0]).join(', ')}${it.parts.length > 4 ? '…' : ''}`, x + w * .05, yy, L * .4, '#5c5446');
}
function drawPassports(g, w, h) {
  g.fillStyle = '#5b4a36'; g.fillRect(0, 0, w, h); g.fillStyle = '#6a573f'; for (let i = 0; i < 60; i++) g.fillRect((i * 97) % w, (i * 53) % h, 3, 3);
  const list = S.items.slice().reverse().slice(0, 6);
  if (!list.length) { txt(g, 'Паспорта появятся здесь, когда снимешь первую сборку с тисков.', w / 2, h / 2, h * .045, '#e9dcc4', 500, FONT, 'center'); return; }
  const cw = w / 3, ch = h / 2; list.forEach((it, i) => { const x = (i % 3) * cw, y = Math.floor(i / 3) * ch; drawPassport(g, x + 10, y + 10, cw - 20, ch - 20, it); g.fillStyle = '#b8b2a6'; g.beginPath(); g.arc(x + cw / 2, y + 18, 6, 0, 7); g.fill(); });
}
function passportsHtml() {
  if (TEST) return; const el = $('paslist'); if (!el) return;
  if (!S.items.length) { el.innerHTML = '<p class="muted">Пока пусто: паспорт появится, когда снимешь первую сборку с тисков.</p>'; return; }
  el.innerHTML = S.items.slice().reverse().map(it => {
    const rows = CMP[it.mode].map(r => { const dv = it.declared[r[0]], mv = it.measured && it.measured[r[0]]; return `<tr><td>${r[1]}</td><td>${dv == null ? '—' : r[2](dv)}</td><td>${mv == null ? '—' : r[2](mv)}</td></tr>`; }).join('');
    const status = it.stamp ? `<span class="tag ok">клеймо ${it.stamp}</span>` : it.broken ? `<span class="tag bad">брак: ${it.broken}</span>` : '<span class="tag">без клейма</span>';
    const [life, unit] = lifeOf(it);
    const pm = passportMeta(it);
    return `<div class="pass"><h4>${it.name} №${it.no}${it.rev > 1 ? ` · ред. ${it.rev}` : ''} ${status} ${pm.serial ? `<span class="tag">${pm.serial}</span>` : '<span class="tag bad">без номера</span>'}</h4><p>Роль: <b>${pm.role}</b> · рама ${pm.frame} · собрано: ${pm.made}${pm.serial ? '' : ` · <b>без номера</b> (${pm.why})`}</p><p class="muted">${fmt(it.kg, it.kg < 10 ? 2 : 0)} кг · ${it.where} · износ ${Math.round(it.wear)}${life ? ' из ' + life + ' ' + unit : ''}</p><table><tr><th></th><th>заявлено</th><th>измерено</th></tr>${rows}</table><p class="muted">Узлы: ${it.parts.join('; ')}.</p><p class="muted">Проба: ${it.proof ? (it.proof.ok ? '125%, выдержал' : 'брак, ' + it.proof.why) : '—'}</p></div>`;
  }).join('');
}

// ---------- what the player looks at ----------
const SCREW_WORD = { out: 'не вкручен', loose: 'недотянут', ok: 'в норме', strip: 'резьба сорвана' };
function describe(id) {
  if (!id) return ['', '']; const [k, a, b] = id.split(':'), top = handTop();
  if (k === 'bin') return [`${MATS[a].name}, Q${GRADES[b].q} ${GRADES[b].name}`, `прочность ${MATS[a].strength} МПа · ток ${fmt(MATS[a].cond * 100)}% · тепло ${fmt(MATS[a].heat * 100)}% · нажми: взять`];
  if (k === 'shelf') return [STD[a].name + ' · стандарт Q500', stdOpen(a) ? 'нажми: взять' : 'откроется по курсу'];
  if (k === 'hstd') return [STD[a].name + ` · ${STD[a].kg} кг`, shipOpen() ? 'нажми: таль несёт на ложемент' : 'откроется восьмым уроком'];
  if (k === 'mach') { const m = machines[a]; return [MACHINES[a].name, m.job ? `работает: ${lc(m.job.name)}` : top && top.kind === 'ingot' ? 'нажми: выбрать деталь и параметры' : `делает: ${MACHINES[a].makes.map(t => lc(TYPES[t].name)).join(', ')}`]; }
  if (k === 'mpart') { const p = S.loose[a]; return p ? [`${p.name}, ${lc(MATS[p.mat].name)} Q${p.q}, ${fmt(p.kg, p.kg < 10 ? 2 : 0)} кг`, p.kg > HEAVY_KG ? 'нажми: таль несёт на ложемент' : 'нажми: взять'] : ['', '']; }
  if (k === 'mfd') { const q = mfdRegion(a, S.pickUv); return q ? q.words : ['Экран верстака', '']; }
  if (k === 'btn3d') { const m = id.slice(6), L = { off: 'Снять оружие (E)', xp: 'Разнос (V)', model: 'Разобрать модель', ex: 'Пример (H)', exit: 'Выйти (Q)', 'l:mode': 'Плата: режим огня', 'l:cut': 'Плата: отсечка по нагреву', 'l:auto': 'Плата: автоспуск' }[m]; return [L || m, m.startsWith('l:') ? 'нажми: переключить' : 'нажми']; }
  if (k === 'osb') { const pg = (PAGES[a] || []).find(p => p[0] === b); return [`Кнопка экрана: ${pg ? pg[1] : b}`, MFD.page[a] === b ? 'эта страница на экране' : 'нажми: открыть страницу']; }
  if (k === 'sstand') { const sl = CRB.standSlots[a], it = sl && (sl.item || sl.left); return [it ? `${it.name} · ${it.role}` : 'Стенд корабельных моделей', sl && sl.item ? (S.mode === 'ship' ? 'нажми: таль поставит на стапель' : 'нажми на стапель, потом на модель') : it ? 'сейчас: ' + it.where : 'пусто']; }
  if (k === 'stand') { const sl = BENCH.standSlots[a], it = sl && (sl.item || sl.left); return [it ? it.name + (roleName(it) ? ' · ' + roleName(it) : '') : 'Стенд моделей', sl && sl.item ? (S.hand.length ? 'руки заняты' : 'нажми: взять и пострелять') : handWeapon() && handWeapon().model ? 'нажми: повесить обратно' : it ? 'модель взята: ' + it.where : 'пусто']; }
  if (k === 'rack') { const it = S.rack[a]; return [it ? `${it.name} №${it.no}` : `Пирамида, ячейка ${+a + 1}`, it ? 'нажми: взять' : handWeapon() ? 'нажми: положить' : 'пусто']; }
  if (k === 'tray') { const pt = S.tray[S.mode].find(p => p.uid === +a); return pt ? [partLine(pt) + `, ${fmt(pt.kg, pt.kg < 10 ? 2 : 0)} кг`, pt.drawer ? 'нажми: на стойку, в свой ряд' : S.grab === pt ? 'нажми: вернуть на стойку' : pt.held ? 'ждёт у гнезда · нажми: сделать текущей' : pt.type === 'housing' && !pt.std ? 'нажми: в тиски' : 'нажми: взять'] : ['', '']; }
  if (k === 'sock') return [SOCK[a].name[0].toUpperCase() + SOCK[a].name.slice(1), S.grab ? `нажми: вставить ${lc(S.grab.name)}` : S.selSock === a ? 'нажми: снять выбор' : 'нажми: подсветить подходящие ряды стойки'];
  if (k === 'screw') { const pt = partByUidAny(+a), s = pt && pt.screws[+b]; return s ? [`Винт ${+b + 1} из ${pt.screws.length} · ${lc(pt.name)}: ${SCREW_WORD[s.state]}${s.state !== 'out' ? ', ' + Math.round(s.t * 100) + '%' : ''}`, S.skill.screw ? 'клик: в зелёную зону · Shift: все винты узла · ПКМ: выкрутить' : 'держи ЛКМ: затянуть · держи ПКМ: выкрутить'] : ['', '']; }
  if (k === 'port') {
    const w = S.wpn[S.mode], pt = partByUid(w, +a); if (!pt) return ['', '']; const [link, dir] = pt.ports[b], to = cableTo(w, +a, b), other = to && partByUid(w, to[0]);
    return [`${LINKS[link].name[0].toUpperCase() + LINKS[link].name.slice(1)}, ${dir === 'out' ? 'выход' : 'вход'} · ${b === 'trig' ? 'спуск корпуса' : lc(pt.name)}`, other ? `соединён: ${lc(other.name)}` : S.cable ? 'нажми: соединить' : 'нажми: начать кабель'];
  }
  if (k === 'cable') { const w = S.wpn[S.mode], c = w.cables[+a]; return c ? [`Кабель: ${LINKS[c.link].name}`, 'нажми: снять'] : ['', '']; }
  if (k === 'inst') { const pt = partByUidAny(+a); if (!pt) return ['', '']; const w = S.wpn[S.mode]; return [partLine(pt), pt === w.housing ? (Object.keys(w.parts).length ? 'корпус снимается последним' : 'нажми: снять с тисков') : pt.screws.some(s => s.state !== 'out') ? 'держат винты: выкрути их, чтобы снять' : 'нажми: снять на коврик']; }
  switch (id) {
    case 'strip_model': return ['Кнопка «Разобрать»', S.mode === 'hand' && S.wpn.hand.housing ? 'нажми: руки разложат модель по стойке' : 'положи модель в тиски, потом нажми'];
    case 'drawer': return ['Ящик вариантов', (BENCH.drawerN || 0) + ' деталей'];
    case 'bench_small': return ['Малый верстак: тиски', handWeapon() ? 'нажми: вернуть оружие в тиски' : S.hand.length ? 'нажми: выложить детали и собирать' : 'нажми: собирать'];
    case 'cradle': return ['Стапель', shipOpen() ? 'нажми: собирать орудие' : 'откроется восьмым уроком'];
    case 'buffer': return ['Ложемент у стапеля', S.hand.length ? 'нажми: выложить детали' : `деталей: ${S.tray.ship.length}`];
    case 'scrap': return ['Ящик лома', S.hand.length ? 'нажми: сдать верхний предмет, материал вернётся' : 'пусто в руках'];
    case 'proof': return ['Камера пробы', handWeapon() ? 'нажми: закрепить' : S.proof.item ? 'нажми: забрать' : 'пусто'];
    case 'proofbtn': return ['Пуск пробы 125%', 'нажми'];
    case 'stamp': return ['Пресс клейма СТ-К', handWeapon() ? 'нажми: поставить клеймо' : 'нужно оружие после пробы'];
    case 'pult_mount': return ['Пульт: НА СТЕНД', 'таль и тележка переносят принятое орудие в створ'];
    case 'pult_back': return ['Пульт: НА СТАПЕЛЬ', 'вернуть орудие со стенда створа'];
    case 'pult_test': return ['Пульт: ИСПЫТАНИЕ', 'стекло вниз, порт открыт, огонь по остову через ворота'];
    case 'pult_proof': return ['Пульт: ПРОБА 125%', 'нажми'];
    case 'pult_stamp': return ['Пульт: КЛЕЙМО', 'клеймо и упаковка в модуль'];
  }
  return [id, ''];
}
function maxDist(id) { return id === 'cradle' || id === 'buffer' || id.startsWith('hstd') || id.startsWith('mpart') ? 5 : 4; }
const pickRay = new T.Raycaster(), ndc = new T.Vector2();
let locked = false; const mouse = { x: 0, y: 0 };
function pick() {
  if (S.mode) {
    // only what is in the scene answers: a build that left the vise keeps its socket rings in the list, and their stale
    // matrices once caught the cursor over a screw of the new build (v4.1 fix)
    ndc.set(mouse.x, mouse.y); pickRay.setFromCamera(ndc, camera); const hits = pickRay.intersectObjects(benchPick, false).filter(h => rooted(h.object)); if (!hits.length) { S.pickUv = null; return null; }
    let best = hits[0]; const near = hits[0].distance, tol = .015 * U(S.mode);
    for (const h of hits) { if (h.distance > near + tol) break; if ((h.object.userData.pri || 0) > (best.object.userData.pri || 0)) best = h; }
    S.pickUv = best.uv || null; return best.object.userData.pick;
  }
  if ((locked && !workMode()) || TEST) ndc.set(0, 0); else ndc.set(mouse.x, mouse.y);
  pickRay.setFromCamera(ndc, camera); const hits = pickRay.intersectObjects(pickables, false); if (!hits.length) return null;
  let best = hits[0]; const near = hits[0].distance;
  for (const h of hits) { if (h.distance > near + .7) break; if ((h.object.userData.pri || 0) > (best.object.userData.pri || 0)) best = h; }
  const id = best.object.userData.pick; return best.distance <= maxDist(id) ? id : null;
}

// ---------- the next step, always on screen ----------
function goal() {
  if (S.mode) {
    if (S.grab) return `В руке: ${lc(S.grab.name)}. Светящиеся кольца — гнёзда, куда она встанет. Нажми на кольцо.`;
    if (S.cable) return `Кабель ${LINKS[S.cable.link].name}: нажми на порт того же цвета (${S.cable.dir === 'out' ? 'вход' : 'выход'}).`;
    const st = lessonStep(); return st ? 'Курс: ' + st : 'Сборка свободная. E — снять оружие, Q — выйти.';
  }
  const hw = handWeapon();
  if (hw) {
    if (hw.broken) return 'Брак после пробы: нажми на верстак, оружие вернётся в тиски для замены детали.';
    if (!hw.measured) { if (!inBooth()) return 'Испытание: огневой рубеж за проёмом в левой стене.'; return hw.mode === 'beam' ? 'Держи ЛКМ: луч 4 секунды.' : hw.mode === 'rail' ? 'Держи ЛКМ: заряд. Отпусти на полном. Сталь 40 мм справа.' : 'Стреляй по плитам: 5 выстрелов, 3 в плиту 25 м. R — перезарядка.'; }
    if (!hw.proof) return 'Проба: камера у левой стены возле проёма, потом красная кнопка.';
    if (!hw.stamp) return hw.proof.ok ? 'Клеймо: пресс справа от камеры пробы.' : 'Брак: верни на тиски и замени деталь.';
    const st = lessonStep(); return st ? 'Курс: ' + st : 'Готово. Стреляй на рубеже или положи в пирамиду (Q).';
  }
  if (S.proof.item) return S.proof.busy ? 'Идёт проба…' : S.proof.item.proof ? 'Забери оружие из камеры пробы.' : 'Камера пробы: красная кнопка на пульте за щитом.';
  const top = handTop();
  if (top && top.kind === 'ingot') return 'Неси материал на станок: нажми на станок, выбери деталь и параметры.';
  if (top && top.kind === 'part') return `Неси ${lc(top.part.name)} на ${top.part.scale === 'hand' ? 'малый верстак' : 'стапель или ложемент'}.`;
  const st = lessonStep(); return st ? 'Курс: ' + st : 'Свободная мастерская: собирай что хочешь.';
}

// ---------- actions ----------
function act(id) {
  if (!id) return; const [k, a, b] = id.split(':');
  if (k === 'bin') return takeBin(a, +b);
  if (k === 'shelf') return takeShelf(a);
  if (k === 'hstd') return takeHeavyStd(a);
  if (k === 'mach') return openMachine(a);
  if (k === 'mpart') return takeMachinePart(+a);
  if (k === 'rack') return rackAct(+a);
  if (k === 'sstand') return shipStandAct(+a);
  if (k === 'stand') return standAct(+a);
  switch (id) {
    case 'bench_small': return benchAct('hand'); case 'cradle': return benchAct('ship'); case 'buffer': return bufferAct(); case 'scrap': return scrapAct();
    case 'strip_model': return stripModel(); case 'drawer': return drawerAct();
    case 'proof': return proofAct(); case 'proofbtn': return proofFire(); case 'stamp': return stampAct();
    case 'pult_test': case 'pult_proof': case 'pult_stamp': case 'pult_mount': case 'pult_back': return pultAct(id);
  }
}
function benchPress(id, shift, dir = 1) {
  if (!id) { if (S.cable) { S.cable = null; say('Кабель отменён.'); } return; }
  const [k, a, b] = id.split(':');
  if (dir < 0) { if (k === 'screw') screwPress(+a, +b, -1, shift); return; }
  if (k === 'tray') return benchClickTray(+a);
  if (k === 'sock') return installTo(a);
  if (k === 'screw') return screwPress(+a, +b, 1, shift);
  if (k === 'port') return portClick(+a, b);
  if (k === 'cable') return cableClick(+a);
  if (k === 'inst') return benchClickPart(+a);
  if (k === 'mfd') return mfdPress(a, S.pickUv);
  if (k === 'osb') return osbPress(a, b);
  if (k === 'btn3d') return mechPress(id.slice(6));
  if (k === 'stand') return standAct(+a);
  if (k === 'sstand') return shipStandAct(+a);
  if (id === 'strip_model') return stripModel();
  if (id === 'drawer') return drawerAct();
}
function press(id, shift) {
  if (S.panel) return;
  if (S.mode) return benchPress(id, shift);
  if (handWeapon() && inBooth()) return trigDown();
  act(id);
}
function release() { if (S.hold && S.hold.kind === 'screw') screwRelease(); trigUp(); }

// ---------- bench panel, schematic, machine panel (HTML) ----------
const CHAIN_NAMES = [['mount', 'КРЕПЁЖ'], ['feed', 'ПОДАЧА'], ['power', 'ЭНЕРГИЯ'], ['signal', 'СИГНАЛ'], ['heat', 'ТЕПЛО']];
const CHAIN_ICON = { ok: ['✓', 'ok'], warn: ['!', 'warn'], fail: ['✕', 'fail'], na: ['·', 'na'] };
function benchHtml() {
  if (TEST) return; const el = $('benchInfo'); if (!el) return;
  if (!S.mode) { $('bench').className = 'bench'; return; }
  $('bench').className = 'bench show m-' + S.mode;
  const sc = S.mode, w = S.wpn[sc], c = compute(w), h = sc === 'hand';
  let html = `<div class="bh"><b>${w.housing ? weaponClass(w, c) : h ? 'Тиски пусты' : 'Стапель пуст'}</b><span>${w.housing ? `${fmt(c.kg, c.kg < 10 ? 2 : 0)} кг` + (h && c.balance != null ? ` · центр тяжести ${c.balance < 0 ? fmt(-c.balance * 100) + ' см перед' : fmt(c.balance * 100) + ' см за'} рукоятью` : '') : 'нажми на корпус на ' + (h ? 'коврике' : 'ложементе')}</span></div>`;
  if (w.housing) {
    html += '<div class="chains">' + CHAIN_NAMES.map(([k, n]) => { const ch = c.chains[k]; if (!ch) return ''; const [ic, cl] = CHAIN_ICON[ch.state]; return `<div class="ch ${cl}" data-chain="${k}"><i>${ic}</i><b>${n}</b><span>${ch.text}</span></div>`; }).join('') + '</div>';
    if (c.mode) html += '<div class="st">' + statRows(c, sc).map(r => `<div><span>${r[1]}</span><b>${r[2]}</b></div>`).join('') + '</div>';
    html += '<div class="col4">';
    if (c.issues.length) html += '<ul class="iss">' + c.issues.map(i => `<li class="${i[0]}">${i[1]}</li>`).join('') + '</ul>';
    if (w.parts.logic) html += `<div class="logic"><b>Плата</b>
      <label>Режим <select data-l="mode">${['одиночный', 'очередь 3', 'авто'].map((t, i) => `<option value="${i}"${w.logic.mode === i ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Отсечка <select data-l="cut">${[0, 60, 80, 95].map(v => `<option value="${v}"${w.logic.cut === v ? ' selected' : ''}>${v ? v + '% нагрева' : 'выкл'}</option>`).join('')}</select></label>
      <label><input type="checkbox" data-l="auto"${w.logic.auto ? ' checked' : ''}> автоспуск на полном заряде</label></div>`;
    const pr = predictLine(w); if (pr) html += `<p class="pr">Расчёт: ${pr}</p>`;
  } else html += '<div class="col4">';
  html += `<div class="bb">${w.housing ? `<button data-b="off">${h ? 'Снять оружие' : 'Принять орудие'} <kbd>E</kbd></button>` : ''}${S.skill.screw && w.housing ? '<button data-b="strip">Разобрать <kbd>X</kbd></button>' : ''}${w.housing ? '<button data-b="xp">' + (LOOK.explode ? 'Собрать' : 'Разнести') + ' <kbd>V</kbd></button>' : ''}${w.housing && Object.keys(w.parts).length && BENCH.tier === 'center' ? '<button data-b="model">Разобрать модель</button>' : ''}<button data-b="ex">Пример <kbd>H</kbd></button><button data-b="exit">Выйти <kbd>Q</kbd></button></div></div>`;
  el.innerHTML = html; drawSchema();
}
function drawSchema(g0, W0, H0) {
  if (TEST) return; const cv = g0 ? null : $('schema'); if (!g0 && (!cv || !S.mode)) return; const g = g0 || cv.getContext('2d'), W = g0 ? W0 : cv.width, Hh = g0 ? H0 : cv.height, w = g0 ? S.wpn[MFD.cur || 'hand'] : S.wpn[S.mode];
  g.fillStyle = '#0c1218'; g.fillRect(0, 0, W, Hh); g.strokeStyle = 'rgba(110,160,190,.09)'; g.lineWidth = 1; for (let x = 0; x < W; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Hh); g.stroke(); } for (let y = 0; y < Hh; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  txt(g, 'СХЕМА · вид сбоку', 8, 10, 10, '#6f8696', 600);
  if (!w.housing) { txt(g, 'нет корпуса', W / 2, Hh / 2, 12, GREY, 500, FONT, 'center'); return; }
  const H = housingDef(w.scale, w.housing.p.size), socks = socketsOf(w);
  // extent along z: housing, barrel tip, stock
  let z0 = -H.dims[2] / 2, z1 = H.dims[2] / 2; const B = w.parts.barrel; if (B) z0 = Math.min(z0, H.so.barrel[2] + muzzleZ(B) - (w.parts.muzzle ? partLen(w.parts.muzzle) : 0)); if (w.parts.stock) z1 = Math.max(z1, H.so.stock[2] + w.parts.stock.p.len);
  const y0 = -H.dims[1] * 1.6, y1 = H.dims[1] * 1.4, k = Math.min((W - 30) / (z1 - z0), (Hh - 34) / (y1 - y0)), ox = 15 - z0 * k, oy = 22 + y1 * k;
  const X = z => ox + z * k, Y = y => oy - y * k;
  g.strokeStyle = '#9fb3c2'; g.lineWidth = 1.5; g.strokeRect(X(-H.dims[2] / 2), Y(H.dims[1] / 2), H.dims[2] * k, H.dims[1] * k);
  const col = pt => ({ ok: GREEN, loose: AMBER, out: '#8a96a2' })[screwState(pt)] || GREEN;
  for (const s of socks) {
    const so = socketPos(w, s); if (!so) continue; const pt = w.parts[s];
    if (!pt) { g.setLineDash([3, 3]); g.strokeStyle = S.grab && accepts(s, S.grab) ? '#8fd3e0' : '#4a5864'; g.beginPath(); g.arc(X(so[2]), Y(so[1]), 6, 0, 7); g.stroke(); g.setLineDash([]); continue; }
    g.strokeStyle = col(pt); g.fillStyle = 'rgba(255,255,255,.04)';
    const len = pt.type === 'barrel' || pt.type === 'rails' ? pt.p.len : pt.type === 'emitter' ? emitterLen(pt.p, pt.scale) : s === 'muzzle' ? partLen(pt) : 0;
    if (len) { const zs = s === 'stock' ? so[2] : so[2] - len, zl = s === 'stock' ? pt.p.len : len; g.fillRect(X(zs), Y(so[1]) - 5, zl * k, 10); g.strokeRect(X(zs), Y(so[1]) - 5, zl * k, 10); }
    else if (s === 'stock') { g.strokeRect(X(so[2]), Y(so[1]) - 7, pt.p.len * k, 14); }
    else { g.fillRect(X(so[2]) - 9, Y(so[1]) - 6, 18, 12); g.strokeRect(X(so[2]) - 9, Y(so[1]) - 6, 18, 12); }
    txt(g, (pt.std ? STD[pt.std].name.replace(/^.*?(СТ-\S+)/, '$1') : TYPES[pt.type].name).slice(0, 14), X(so[2]), Y(so[1]) + (so[4] < 0 ? 16 : -14), 9, '#b9c8d4', 500, FONT, 'center');
  }
  // cables
  const portXY = (uid, pid) => { const pt = partByUid(w, uid); const [, , x, y, z] = pt.ports[pid]; const base = pt === w.housing ? [0, 0, 0] : socketPos(w, pt.sock); return [X(base[2] + z), Y(base[1] + y)]; };
  for (const c of w.cables) { const a = portXY(c.a[0], c.a[1]), b = portXY(c.b[0], c.b[1]); g.strokeStyle = LINKS[c.link].css; g.lineWidth = 2.4; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 18, b[0], b[1]); g.stroke(); }
  // trigger
  const tp = portXY(w.housing.uid, 'trig'); g.fillStyle = LINKS.signal.css; g.beginPath(); g.arc(tp[0], tp[1], 3.5, 0, 7); g.fill(); txt(g, 'спуск', tp[0] + 6, tp[1] + 8, 9, '#c9b36a');
  // centre of mass vs grip
  if (w.scale === 'hand') { const c = compute(w); g.fillStyle = '#e6c440'; g.beginPath(); g.moveTo(X(c.comZ), Y(y0 * .7)); g.lineTo(X(c.comZ) - 5, Y(y0 * .7) + 8); g.lineTo(X(c.comZ) + 5, Y(y0 * .7) + 8); g.fill(); txt(g, 'ЦТ', X(c.comZ), Y(y0 * .7) + 15, 9, '#e6c440', 600, FONT, 'center'); g.strokeStyle = '#6f8696'; g.beginPath(); g.moveTo(X(H.grip[0]), Y(-H.dims[1] / 2)); g.lineTo(X(H.grip[0]), Y(-H.dims[1] / 2 - H.grip[1])); g.stroke(); }
}
function showMachinePanel() {
  if (TEST) return; const pn = S.panel, mc = MACHINES[pn.mid], h = handTop(), el = $('mpanel');
  if (document.pointerLockElement) document.exitPointerLock();
  const t = TYPES[pn.type];
  let html = `<div class="mh"><b>${mc.name}</b><span>материал: ${MATS[h.mat].name}, Q${GRADES[h.gi].q}</span></div><div class="types">`
    + mc.makes.map(ty => `<button data-t="${ty}" class="${ty === pn.type ? 'on' : ''}"${typeOpen(ty) ? '' : ' disabled title="откроется по курсу"'}>${TYPES[ty].name}</button>`).join('') + '</div><div class="prm">';
  for (const prm of t.params) {
    if (prm.opts) html += `<div class="row"><span>${prm.name}</span><div class="opts">${prm.opts.map(v => `<button data-o="${prm.k}:${v}" class="${pn.p[prm.k] === v ? 'on' : ''}">${optLabel(pn.type, prm.k, v, mc.scale)}</button>`).join('')}</div></div>`;
    else { const r = paramRange(pn.type, prm, mc.scale); html += `<div class="row"><span>${prm.name}</span><input type="range" data-r="${prm.k}" min="${r.min}" max="${r.max}" step="${r.step}" value="${pn.p[prm.k]}"><em id="rv_${prm.k}"></em></div>`; }
  }
  html += '</div><div id="mprev" class="prev"></div><div class="mb"><button data-go="1" class="go">Запустить станок</button><button data-x="1">Отмена <kbd>Esc</kbd></button></div>';
  el.innerHTML = html; el.className = 'mpanel show'; mpanelPreview();
}
function mpanelPreview() {
  const pn = S.panel, mc = MACHINES[pn.mid], h = handTop(); if (!pn || !h) return;
  for (const prm of TYPES[pn.type].params) { const e = $('rv_' + prm.k); if (e) e.textContent = prm.range ? (mc.scale === 'hand' ? Math.round(pn.p[prm.k] * 100) + ' см' : fmt(pn.p[prm.k], 1) + ' м') : pn.p[prm.k]; }
  const kg = partKg(pn.type, pn.p, h.mat, mc.scale), note = matNote(pn.type, h.mat);
  $('mprev').innerHTML = `<b>${partName(pn.type, pn.p, mc.scale)}</b><span>${fmt(kg, kg < 10 ? 2 : 0)} кг · ${machineTime(pn.type, pn.p, mc.scale)} с${kg > HEAVY_KG ? ' · больше 25 кг: понесёт таль' : ''}</span>${note ? `<p>${note}</p>` : ''}`;
}
function hideMachinePanel() { if (TEST) return; $('mpanel').className = 'mpanel'; S.panel = null; if (typeof relock === 'function') relock(); }
let relock = null;

// ---------- picture in picture ----------
const pipCam = new T.PerspectiveCamera(30, 4 / 3, .004, 3000); pipCam.rotation.order = 'YXZ';
let hoverG = null, hoverFor = null;
function hoverGhost(sock) {
  if (!sock || !S.grab || !S.mode) { if (hoverG) { hoverG.parent && hoverG.parent.remove(hoverG); hoverG = null; hoverFor = null; } return; }
  if (hoverFor === S.grab.uid + ':' + sock) return; hoverGhost(null);
  const w = S.wpn[S.mode], s = socketPos(w, sock); if (!s) return; const pt = S.grab;
  hoverG = pt.std ? buildPartMesh(null, pt.scale, pt.std, {}, null, 500, true) : buildPartMesh(pt.type, pt.scale, null, pt.p, pt.mat, pt.q, true);
  hoverG.traverse(c => { if (c.isMesh) { c.material = c.material.clone(); c.material.opacity = .4; c.material.color.setHex(0x9fe6f2); } });
  hoverG.position.set(s[0], s[1], s[2]); w.group.add(hoverG); hoverFor = pt.uid + ':' + sock; sfx('tick', .9);
}
function lensTarget() {
  if (!S.mode) return null; let obj = null, n = null, gauge = null;
  const sid = S.hold && S.hold.kind === 'screw' ? `screw:${S.hold.pt.uid}:${S.hold.i}` : focusId;
  if (!sid) return null; const [k, a, b] = sid.split(':');
  if (k === 'screw') { const pt = partByUidAny(+a); const s = pt && pt.screws[+b]; if (!s || !s.mesh) return null; obj = s.mesh; n = s.mesh.userData.n.clone(); gauge = s; }
  else if (k === 'port') { const pt = partByUid(S.wpn[S.mode], +a); obj = pt && pt.portMesh && pt.portMesh[b]; }
  else if (k === 'sock') { const r = S.wpn[S.mode].rings[a]; obj = r; }
  if (!obj) return null; return { obj, n, gauge, label: describe(sid)[0] };
}
const _v = new T.Vector3(), _q = new T.Quaternion();
// the camera in the chamber's corner frames the weapon on its mount: it fills about half the picture (critique §4.3: ≥40%)
function proofLook() {
  const it = S.proof.item; pipCam.fov = 50; pipCam.near = .02; const dir = new T.Vector3(.35, .3, .89).normalize();
  if (!it) { pcMount.getWorldPosition(_v); pipCam.position.copy(_v).addScaledVector(dir, .8); pipCam.lookAt(_v); return; }
  const b = weaponBox(it.w), f = fitDistance(b, dir, .78, .7, 4 / 3, 50), d = Math.min(f.d, .9);
  pipCam.position.copy(f.c).addScaledVector(dir, d); pipCam.lookAt(f.c);
}
function pipList() {
  const L = [];
  if (!S.pip) return L;
  if (S.mode) { const t = lensTarget(); if (t) L.push({ el: 'pipLens', label: t.label, set: () => {
    t.obj.getWorldPosition(_v); const u = U(S.mode), dir = camera.getWorldDirection(new T.Vector3());
    const off = (t.n ? t.n.clone().applyQuaternion(t.obj.parent.getWorldQuaternion(_q)) : dir.clone().negate()).multiplyScalar(.07 * u).add(dir.clone().negate().multiplyScalar(.05 * u)).add(new T.Vector3(0, .02 * u, 0));
    pipCam.position.copy(_v).add(off); pipCam.lookAt(_v); pipCam.fov = 34; pipCam.near = .002 * u; }, gauge: t.gauge }); return L; }
  const hw = handWeapon();
  if (hw && S.scope && hw.w.parts.optic) { const z = STD[hw.w.parts.optic.std].zoom; L.push({ el: 'pipScope', label: `Прицел ×${z}`, set: () => { pipCam.position.copy(camera.getWorldPosition(_v)); const d = fwdFree(); pipCam.lookAt(_v.clone().add(d)); pipCam.fov = 62 / z; pipCam.near = .1; } }); }
  if (hw && inBooth()) L.push({ el: 'pipCam', label: 'Плита 25 м · камера стенда', set: () => { const p = plates.p25.position; pipCam.position.set(p.x + 2.6, p.y + .5, p.z + .9); pipCam.lookAt(p); pipCam.fov = 22; pipCam.near = .05; } });
  else if (S.pipProof > 0 || (S.proof.item && Math.hypot(P.x - PCD.x, P.z - PCD.z) < 3.2)) L.push({ el: 'pipCam', label: S.pipProof > 0 ? 'Камера пробы · замедление' : 'Камера пробы · внутри', set: proofLook });
  else if (S.pipShip > 0) L.push({ el: 'pipCam', label: 'Остов «Борей», 320 м', set: () => { pipCam.position.set(HULK.x - 60, HULK.y + 6, HULK.z + 18); pipCam.lookAt(HULK.x, HULK.y, HULK.z); pipCam.fov = 32; pipCam.near = .5; } });
  return L;
}
let pipShown = '';
// the callout: a thin accent line from the hovered panel row to the part it names
function drawCallout() {
  const svg = $('callout'); if (!svg) return; const p = HI.row && S.mode ? chainScreen() : null;
  if (!p || !HI.row.isConnected) { if (svg.style.display !== 'none') svg.style.display = 'none'; return; }
  const st = $('stage').getBoundingClientRect(), r = HI.row.getBoundingClientRect(), x0 = r.right - st.left, y0 = r.top + r.height / 2 - st.top, x1 = p.x * st.width, y1 = p.y * st.height;
  svg.style.display = 'block'; svg.setAttribute('viewBox', `0 0 ${st.width} ${st.height}`);
  svg.innerHTML = `<polyline points="${x0},${y0} ${x0 + 24},${y0} ${x1},${y1}" fill="none" stroke="#F08A4B" stroke-width="1.5"/><circle cx="${x1}" cy="${y1}" r="${p.empty ? 7 : 4}" fill="${p.empty ? 'none' : '#F08A4B'}" stroke="#F08A4B" stroke-width="1.5"/><circle cx="${x0}" cy="${y0}" r="2.5" fill="#F08A4B"/>`;
}
// hovering a port lights the cable that runs from it, end to end (critique §4.9)
let glowC = null;
function portGlow(id) {
  if (glowC) { if (glowC.mesh && glowC.mesh.material === hiCable) glowC.mesh.material = cableMats[glowC.link]; glowC = null; }
  if (!id || !S.mode || !String(id).startsWith('port:')) return;
  const [, uid, pid] = id.split(':'), w = S.wpn[S.mode];
  const c = w.cables.find(c => (String(c.a[0]) === uid && c.a[1] === pid) || (String(c.b[0]) === uid && c.b[1] === pid));
  if (c && c.mesh && !HI.key) { c.mesh.material = hiCable; glowC = c; }
}
function renderPips() {
  const L = pipList(), names = L.map(p => p.el).join(',');
  if (names !== pipShown) { ['pipLens', 'pipScope', 'pipCam'].forEach(id => { $(id).className = 'pip ' + id + (L.some(p => p.el === id) ? ' show' : ''); }); pipShown = names; const lensOn = L.some(p => p.el === 'pipLens'), stg = $('stage'); if (stg) stg.classList.toggle('lensOn', lensOn); }
  if (!L.length) return;
  const cr = canvas.getBoundingClientRect(); handG.visible = false; renderer.setScissorTest(true);
  for (const p of L) {
    const el = $(p.el), r = el.getBoundingClientRect(), x = r.left - cr.left, y = cr.bottom - r.bottom, w = r.width, h = r.height;
    el.querySelector('.lab').textContent = p.label; p.set(); pipCam.aspect = w / h; pipCam.updateProjectionMatrix();
    renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(scene, pipCam);
    if (p.el === 'pipLens') drawGauge(p.gauge);
  }
  renderer.setScissorTest(false); renderer.setViewport(0, 0, cr.width, cr.height); handG.visible = !S.mode;
}
function drawGauge(s) {
  const cv = $('gauge'); if (!cv) return; const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.clearRect(0, 0, W, H);
  if (!s) { cv.style.display = 'none'; return; } cv.style.display = 'block';
  const cx = W / 2, cy = H * .9, r = H * .72, a0 = Math.PI * 1.1, a1 = Math.PI * 1.9, ang = v => a0 + (a1 - a0) * clamp(v / 1.2, 0, 1);
  g.lineWidth = 9; const seg = (v0, v1, c) => { g.strokeStyle = c; g.beginPath(); g.arc(cx, cy, r, ang(v0), ang(v1)); g.stroke(); };
  seg(0, .78, 'rgba(242,180,90,.55)'); seg(.78, .96, '#7fc89a'); seg(.96, 1.04, 'rgba(127,200,154,.45)'); seg(1.04, 1.2, '#e0644a');
  const a = ang(s.t); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 1.05, cy + Math.sin(a) * r * 1.05); g.stroke();
  txt(g, `${Math.round(s.t * 100)}%`, cx, cy - r * .35, 16, s.state === 'strip' ? RED : s.t >= .78 && s.t <= 1.04 ? GREEN : AMBER, 700, MONO, 'center');
  txt(g, SCREW_WORD[s.state], cx, cy - r * .1, 11, '#b9c2ca', 500, FONT, 'center');
}

// ---------- frame update ----------
const keys = {};
function free(x, z) {
  const r = .3, inRoom = x > ROOM.x0 + r && x < ROOM.x1 - r && z > ROOM.z0 + r && z < ROOM.z1 - r;
  const inBoothA = x <= ROOM.x0 + r && x > -14.1 + r && z > RG.z0 + r && z < RG.z1 - r;
  // the bay inside is free to walk; the gate's line only while the glass is up
  const inBayZone = x < BAY.x1 - r && z > BAY.z0 + r && z < BAY.z1 - r && (x > ROOM.x1 + .35 || (x >= ROOM.x1 - r - .01 && S.shutterView > .8 && z > -3.9 && z < 2.9));
  if (!inRoom && !inBoothA && !inBayZone) return false;
  for (const c of colliders) if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return false;
  return true;
}
function walk(dt) {
  let f = 0, s = 0; if (keys.KeyW || keys.ArrowUp) f++; if (keys.KeyS || keys.ArrowDown) f--; if (keys.KeyD || keys.ArrowRight) s++; if (keys.KeyA || keys.ArrowLeft) s--;
  if (!f && !s) return; const len = Math.hypot(f, s); f /= len; s /= len;
  const sp = (keys.ShiftLeft || keys.ShiftRight ? 4.4 : 2.6) * (handKg() > 12 ? .7 : 1);
  const dx = (-Math.sin(P.yaw) * f + Math.cos(P.yaw) * s) * sp * dt, dz = (-Math.cos(P.yaw) * f - Math.sin(P.yaw) * s) * sp * dt;
  if (free(P.x + dx, P.z)) P.x += dx; if (free(P.x, P.z + dz)) P.z += dz; P.bob += dt * sp * 2.2;
}
let boardT = 0, pickT = 0, focusId = null, tempCable = null;
function update(rdt) {
  if (S.slowT > 0) S.slowT -= rdt; const dt = rdt * (S.slowT > 0 ? S.slow : 1);
  S.clock += dt; heroTick(rdt); if (BATCH.buckets.length) batchWatch(); shadowTick(); labelCull();
  for (let i = S.timers.length - 1; i >= 0; i--) if (S.timers[i].t <= S.clock) { const t = S.timers.splice(i, 1)[0]; t.fn(); }
  S.recoil = Math.max(0, S.recoil - rdt * 7); S.shake = Math.max(0, S.shake - rdt);
  lookTick(rdt); aimTick(rdt);
  if (S.mode) benchCamera(rdt);
  else {
    if (!S.panel) walk(rdt);
    // what the hands carry pulls the eye down a little: 25 kg is 7 cm lower (tactile slice: weight you can see)
    camera.position.set(P.x + (rand() - .5) * S.shake * .05, 1.66 - Math.min(.07, handKg() * .0028) + Math.sin(P.bob) * .018 + (rand() - .5) * S.shake * .05, P.z);
    camera.rotation.set(P.pitch + S.recoil * .02, P.yaw, 0); camera.updateMatrixWorld();
  }
  handG.visible = !S.mode;
  const hw = handWeapon(); if (hw && hw.hold) { hw.group.position.z = hw.hold.z + S.recoil * .05; hw.group.rotation.x = S.recoil * .12; hw.group.position.y = hw.hold.y - (S.scope ? .02 : 0); }
  if (S.hold && S.hold.kind === 'screw') screwTick(dt);
  // slide-in animations on both benches
  flightsTick(rdt); for (const sc of ['hand', 'ship']) { const w = S.wpn[sc]; for (let i = w.anim.length - 1; i >= 0; i--) { const a = w.anim[i]; if (a.fly) { if (stepFlight(a, rdt)) { w.anim.splice(i, 1); if (a.pt.screws.length && a.pt.sock) screwLook(a.pt, 0); rebuildCables(w); } continue; } a.t += rdt; const k = clamp(a.t / a.dur, 0, 1); a.pt.mesh.position.lerpVectors(a.from, a.to, backOut(k)); if (k >= 1) { w.anim.splice(i, 1); if (a.done) a.done(); if (a.pt.screws.length) screwLook(a.pt, 0); rebuildCables(w); } } }
  armsTick(rdt); stripTick(rdt); revTick(rdt); if (BENCH.drawer) { const d = BENCH.drawer, z0 = d.userData.z0 === undefined ? (d.userData.z0 = d.position.z) : d.userData.z0; d.position.z += (z0 + (BENCH.drawerOpen ? .3 : 0) - d.position.z) * Math.min(1, rdt * 8); } ghostsTick(); if ((S.cableT = (S.cableT || 0) - rdt) <= 0) { S.cableT = .25; cableHints(); }
  if (driverT > 0) { driverT -= rdt; if (driverT <= 0 && !S.hold) driverHome(); }
  machinesTick(dt); craneTick(dt);
  // trigger
  if (S.trig && hw) {
    const R = rangeFor(hw);
    if (S.trig.kind === 'gun') gunTick(dt);
    else if (S.trig.kind === 'beam') beamTick(hw, R, dt);
    else if (S.trig.kind === 'charge') { S.trig.c = Math.min(1, S.trig.c + dt / hw.c.st.charge); S.trig.snd.set(S.trig.c); coilGlow(hw, S.trig.c); mark('range'); if (S.trig.c >= 1 && hw.c.st.auto) { flag('auto_release'); trigUp(); } }
  } else if (S.trig) { if (S.trig.snd) S.trig.snd.stop(); S.trig = null; beamFx(null); }
  if (S.range) { const R = S.range; if (R.reload > 0) R.reload = Math.max(0, R.reload - dt); if (R.over > 0) { R.over -= dt; R.heat = Math.max(0, R.heat - dt / 2.2); if (R.over <= 0) { R.over = 0; R.heat = Math.min(R.heat, .3); } mark('range'); } else if (!S.trig || S.trig.kind !== 'beam') { if (R.heat > 0) { R.heat = Math.max(0, R.heat - dt / 2.5); mark('range'); } } }
  S.doorView = lerp(S.doorView || 0, S.doorT, Math.min(1, dt * 1.2)); shieldMat.opacity = .12 * S.doorView; bayTick(dt);
  for (let i = fx.length - 1; i >= 0; i--) {
    const e = fx[i]; e.t += dt; const k = e.t / e.life;
    if (k >= 1) { if (e.keep) { e.o.intensity = 0; if (e === flashFx) flashFx = null; } else fxDispose(e.o); fx.splice(i, 1); continue; }
    if (e.light) e.o.intensity = e.light * (1 - k);
    if (e.fade) e.o.material.opacity = .9 * (1 - k);
    if (e.grow) e.o.scale.multiplyScalar(1 + dt * e.grow);
    if (e.v) { e.v.y -= dt * 4; e.o.position.addScaledVector(e.v, dt); }
    if (e.o.isSprite && !e.grow && !e.v) e.o.material.opacity = 1 - k;
  }
  if (S.ship && S.ship.charging) mark('ship'); shipBeamTick();
  if (S.pipProof > 0) S.pipProof -= rdt;
  // rings breathe; the grabbed part's ghost follows the hovered ring
  if (S.mode) { const w = S.wpn[S.mode]; for (const k in w.rings) w.rings[k].userData.ring.material.opacity = .55 + .35 * Math.sin(S.clock * 6); hoverGhost(focusId && focusId.startsWith('sock:') && (S.mode !== 'hand' || BENCH.tier === 'center') ? focusId.slice(5) : null); }
  cableDangle();
  courseTick();
  pickT -= rdt; if (pickT <= 0) { pickT = .05; const nf = (hw && inBooth() && !S.mode) ? null : pick(); const mw = S.mode === 'hand' ? mfdHover(nf, S.pickUv) : null; if (nf !== focusId || (mw && mw[0] !== S._mfdW)) { S._mfdW = mw && mw[0]; focusId = nf; showFocus(); portGlow(focusId); rackHover(focusId); } }
  boardT -= rdt; if (boardT <= 0) { boardT = .12; flush(); }
  if (TEST) return;
  if (sayTimer > 0) { sayTimer -= rdt; if (sayTimer <= 0) $('say').className = 'say'; }
  const hr = $('hold'); if (S.hold && S.hold.kind === 'screw') { const s = S.hold.pt.screws[S.hold.i]; hr.style.setProperty('--p', (s.t / 1.2 * 100).toFixed(1)); hr.className = 'hold show ' + (s.t > TORQ.strip ? 'bad' : s.t >= TORQ.ok0 && s.t <= TORQ.ok1 ? 'good' : ''); } else hr.className = 'hold';
  const mt = $('meter');
  if (S.trig && S.trig.kind === 'charge') { mt.className = 'meter show'; mt.style.setProperty('--p', (S.trig.c * 100).toFixed(0)); mt.dataset.l = S.trig.c >= .98 ? 'ПОЛНЫЙ ЗАРЯД' : 'заряд ' + Math.round(S.trig.c * 100) + '%'; }
  else if (S.range && hw && hw.mode === 'beam' && inBooth()) { mt.className = 'meter show heat'; mt.style.setProperty('--p', (S.range.heat * 100).toFixed(0)); mt.dataset.l = S.range.over > 0 ? 'перегрев' : 'нагрев ' + Math.round(S.range.heat * 100) + '%' + (hw.c.st.cut ? ` · отсечка ${hw.c.st.cut}%` : ''); }
  else if (S.range && hw && S.range.reload > 0) { mt.className = 'meter show'; mt.style.setProperty('--p', ((1 - S.range.reload / 1.4) * 100).toFixed(0)); mt.dataset.l = 'перезарядка'; }
  else if (hw && hw.mag && inBooth()) { mt.className = 'meter show ammo'; mt.style.setProperty('--p', (hw.ammo / hw.mag * 100).toFixed(0)); mt.dataset.l = `${hw.ammo} / ${hw.mag}`; }
  else mt.className = 'meter';
}
// a cable being laid hangs from its port to the cursor
function cableDangle() {
  if (!S.mode || !S.cable || TEST) { if (tempCable) { tempCable.parent && tempCable.parent.remove(tempCable); tempCable = null; } return; }
  const w = S.wpn[S.mode], pt = partByUid(w, S.cable.uid); if (!pt) return; w.group.updateMatrixWorld(true);
  const a = w.group.localToWorld(portPos(w, S.cable.uid, S.cable.pid)); pickRay.setFromCamera(new T.Vector2(mouse.x, mouse.y), camera);
  const b = pickRay.ray.origin.clone().addScaledVector(pickRay.ray.direction, a.distanceTo(camera.position) * .92), mid = a.clone().lerp(b, .5); mid.y -= .03 * U(S.mode);
  const geo = new T.TubeGeometry(new T.QuadraticBezierCurve3(a, mid, b), 16, LINKS[S.cable.link].r * 2.5 * U(S.mode), 6, false);
  if (!tempCable) { tempCable = new T.Mesh(geo, new T.MeshStandardMaterial({ color: LINKS[S.cable.link].col, roughness: .5, emissive: LINKS[S.cable.link].col, emissiveIntensity: .3 })); scene.add(tempCable); }
  else { tempCable.geometry.dispose(); tempCable.geometry = geo; tempCable.material.color.setHex(LINKS[S.cable.link].col); tempCable.material.emissive.setHex(LINKS[S.cable.link].col); }
}
function flush() {
  if (!dirty.size) return;
  for (const d of dirty) {
    if (d.startsWith('mach_')) { const m = machines[d.slice(5)]; if (m) m.disp.userData.redraw(); }
    else if (d === 'bins') { for (const k in bins) { bins[k].tag.userData.redraw(); const [mk, gi] = k.split(':'); if (gi === '2') bins[k].ing.children.forEach((c, i) => { c.visible = i < stockLeft(mk, 2); }); } }
    else if (d === 'range') rangeTablo.userData.redraw(); else if (d === 'ship') shipTablo.userData.redraw();
    else if (d === 'pass') { passBoard.userData.redraw(); passportsHtml(); }
    else if (d === 'course') { courseBoard.userData.redraw(); courseBoard2.userData.redraw(); courseHtml(); }
    else if (d === 'bench') { benchHtml(); if (S.mode || S.flags.bench_hand) { mfdDraw(); mechSync(); } }
    else if (d === 'cards') { for (const id in machines) machines[id].disp.userData.redraw(); }
    else if (d === 'goal' && !TEST) { $('goal').textContent = goal(); keysHtml(); }
  }
  dirty.clear();
}
function showFocus() {
  if (TEST) return; const el = $('focus');
  if (!focusId) { el.className = 'focus'; return; }
  const [n, a] = describe(focusId); el.innerHTML = `<b>${n}</b>${a ? `<span>${a}</span>` : ''}`; el.className = 'focus show' + (S.mode ? ' bench' : '');
}
// effects own their geometry and material (the sprite texture is shared and stays): free them, or the GPU keeps them
function fxDispose(o) { scene.remove(o); if (o.userData.shared) return; if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material) o.material.dispose(); }
function keysHtml() {
  if (TEST) return; const el = $('keys'); if (!el) return; if (el.classList.contains('hide')) { el.innerHTML = ''; return; }
  el.innerHTML = S.mode
    ? '<b>Верстак</b><span>Мышь: курсор руки · <kbd>ПКМ</kbd> обзор головой и обратно</span><span><kbd>ЛКМ</kbd> взять, вставить, затянуть (держать)</span><span><kbd>ПКМ</kbd> на винте: выкрутить (держать)</span><span>Колесо: ближе к точке под курсором · <kbd>C</kbd> вернуть взгляд</span><span><kbd>A</kbd><kbd>D</kbd> повернуть тиски · <kbd>V</kbd> разнос · <kbd>E</kbd> снять · <kbd>Q</kbd> выйти</span>'
    : '<b>Мастерская</b><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> идти · <kbd>Shift</kbd> быстрее</span><span><kbd>ЛКМ</kbd> действие, выстрел · <kbd>ПКМ</kbd> или <kbd>Z</kbd> прицел</span><span><kbd>Q</kbd> положить верхний предмет · <kbd>R</kbd> перезарядка · <kbd>Tab</kbd> курсор руки</span><span><kbd>P</kbd> картинка в картинке · <kbd>J</kbd> паспорта и журнал · <kbd>K</kbd> скрыть подсказку</span>';
}

// ---------- the mouse, from the tactile slice ----------
// Locked (the default): the mouse turns the view and a dot is the crosshair; a click acts on what is under the dot.
// At the bench the head turns around the eye within a reach (55° to the sides, 20° up, 26° down); past the reach the
// body steps around the vise. Tab (or holding the right button) gives a hand cursor that stays inside the screen; resting
// it at an edge turns the view slowly. Z held looks closer, toward the cursor; the wheel with Z changes how much.
const WORK = { on: false, rmb: false }, AIM = { x: 0, y: 0 }, ZH = { held: false, lv: 3, ty: null, said: false }, HEAD = { yaw: .95, up: .35, down: .45 };
const workMode = () => locked && (WORK.on || WORK.rmb);
// the crosshair sits where the weapon is framed: the middle of the free zone between the panels, not of the window
function aimPoint() {
  if (S.mode && BV.fit && BV.fit.z) { const z = BV.fit.z; AIM.x = (z.x0 + z.x1) / z.W - 1; AIM.y = 1 - (z.y0 + z.y1) / z.H; } else { AIM.x = 0; AIM.y = 0; }
}
// the bench lens is narrower (34° against 62°), so the head turns slower per pixel: the dot crosses the screen as fast as when walking
const benchK = () => .0022 * (benchFov() / 62) / (BV.zk || 1);
function benchLook(dx, dy) {
  const k = benchK(); let hy = BV.hy - dx * k, hp = BV.hp - dy * k;
  const oy = hy - clamp(hy, -HEAD.yaw, HEAD.yaw), op = hp - clamp(hp, -HEAD.down, HEAD.up); BV.hy = hy - oy; BV.hp = hp - op;
  if (oy) { BV.yaw += oy; BV.yawT = undefined; BV.yawUser = true; }
  if (op) { BV.pitch = clamp(BV.pitch - op, -.2, 1.45); BV.pitch0 = undefined; BV.yawUser = true; }
}
function walkLook(dx, dy) { const k = .0022 / (S.scope ? 3 : 1) / (1 + handKg() / 25); P.yaw -= dx * k; P.pitch = clamp(P.pitch - dy * k, -1.35, 1.35); }
function cursorBy(dx, dy) { const r = canvas.getBoundingClientRect(); mouse.x = clamp(mouse.x + dx / (r.width / 2), -.98, .98); mouse.y = clamp(mouse.y - dy / (r.height / 2), -.98, .98); }
function setWork(on) {
  WORK.on = on; if (on || WORK.rmb) { mouse.x = AIM.x; mouse.y = AIM.y; }
  if (!TEST) $('stage').classList.toggle('work', workMode());
}
// the wheel at the bench narrows the view toward what is under the cursor, the way a map zooms to the pointer: the head
// turns by the share of the angle that keeps that point under the cursor, 1× to 5×
function wheelZoom(r) {
  const z0 = BV.zw || 1, z1 = clamp(z0 * r, 1, 5); if (z1 === z0) return; BV.zw = z1;
  if (workMode()) { pickRay.setFromCamera(new T.Vector2(mouse.x, mouse.y), camera); const d = pickRay.ray.direction.clone().transformDirection(camera.matrixWorldInverse);
    pickRay.setFromCamera(new T.Vector2(AIM.x, AIM.y), camera); const c = pickRay.ray.direction.clone().transformDirection(camera.matrixWorldInverse);
    const ty = Math.atan2(-d.x, -d.z) - Math.atan2(-c.x, -c.z), tp = Math.asin(clamp(d.y, -1, 1)) - Math.asin(clamp(c.y, -1, 1)), f = 1 - z0 / z1, k = benchK(); benchLook(-ty * f / k, -tp * f / k); }
  if (!S._wheelSaid) { S._wheelSaid = true; say('Колесо: ближе к точке под курсором и обратно. C — вернуть взгляд.'); }
}
function zoomStart() {
  if (!S.mode || ZH.held) return; ZH.held = true; ZH.ty = null;
  if (workMode() && Math.hypot(mouse.x - AIM.x, mouse.y - AIM.y) > .02) {
    // turn the head to the point under the cursor while the view narrows; the cursor rides back to the crosshair
    pickRay.setFromCamera(new T.Vector2(mouse.x, mouse.y), camera); const d = pickRay.ray.direction.clone().transformDirection(camera.matrixWorldInverse);
    ZH.ty = Math.atan2(-d.x, -d.z); ZH.tp = Math.asin(clamp(d.y, -1, 1)); ZH.done = 0;
  }
  if (!ZH.said) { ZH.said = true; say('Z: смотреть ближе. Колесо при зажатой Z: сильнее или слабее.'); }
}
function aimTick(dt) {
  if (TEST) return;
  aimPoint(); const wk = workMode();
  if (locked && !wk) { mouse.x = AIM.x; mouse.y = AIM.y; }
  if (S.mode) {
    const want = ZH.held ? ZH.lv : (BV.zw || 1); BV.zk += (want - BV.zk) * (1 - Math.exp(-dt * 9)); if (Math.abs(BV.zk - want) < .002) BV.zk = want;
    if (ZH.held && ZH.ty !== null) {
      const e = 1 - Math.exp(-dt * 10), a = ZH.ty * e, b = ZH.tp * e; ZH.ty -= a; ZH.tp -= b; const k = benchK(); benchLook(-a / k, -b / k);
      mouse.x += (AIM.x - mouse.x) * e; mouse.y += (AIM.y - mouse.y) * e; if (Math.abs(ZH.ty) < .002 && Math.abs(ZH.tp) < .002) ZH.ty = null;
    }
  } else if (BV.zk !== 1) BV.zk = 1;
  // the hand cursor resting at an edge turns the view slowly, faster the deeper it sits
  if (wk && !S.mode && !(ZH.held && ZH.ty !== null)) {
    const ex = Math.abs(mouse.x) > .88 ? Math.sign(mouse.x) * (Math.abs(mouse.x) - .88) / .1 : 0, ey = Math.abs(mouse.y) > .85 ? Math.sign(mouse.y) * (Math.abs(mouse.y) - .85) / .13 : 0;
    if (ex || ey) { if (S.mode) { const k = benchK(); benchLook(ex * .8 * dt / k, -ey * .5 * dt / k); } else { P.yaw -= ex * .9 * dt; P.pitch = clamp(P.pitch + ey * .6 * dt, -1.35, 1.35); } }
  }
  const st = $('stage'), r = canvas.getBoundingClientRect(), px = v => ((v + 1) / 2 * r.width).toFixed(0) + 'px', py = v => ((1 - v) / 2 * r.height).toFixed(0) + 'px';
  const ax = px(AIM.x), ay = py(AIM.y), hx = px(mouse.x), hy = py(mouse.y), key = ax + ay + hx + hy;
  if (st._aim !== key) { st._aim = key; st.style.setProperty('--ax', ax); st.style.setProperty('--ay', ay); st.style.setProperty('--hx', locked || S.mode ? hx : ax); st.style.setProperty('--hy', locked || S.mode ? hy : ay); }
}
// the panels are in the window, not in the world, so the hand cursor presses them too: what is under it gets the click
function domAt() {
  if (TEST || !workMode()) return null; const r = canvas.getBoundingClientRect();
  const el = document.elementFromPoint(r.left + (mouse.x + 1) / 2 * r.width, r.top + (1 - mouse.y) / 2 * r.height);
  return el && el !== canvas && $('stage').contains(el) ? el : null;
}
function domClick() {
  const el = domAt(); if (!el) return false;
  const sel = el.closest('select'); if (sel) { sel.selectedIndex = (sel.selectedIndex + 1) % sel.options.length; sel.dispatchEvent(new Event('change', { bubbles: true })); return true; }
  const lab = el.closest('label'), inp = el.closest('input') || (lab && lab.querySelector('input'));
  if (inp) { inp.click(); return true; }
  const b = el.closest('button,[data-chain],.keys'); if (b) { b.click(); return true; }
  return !!el.closest('.bench,.course,.mpanel,.ledger,.keys,.tools,.pip');
}
function domHover() {
  const el = domAt(), row = el ? el.closest('.ch[data-chain]') : null;
  if (row !== HI.row) { hoverChain(row ? row.dataset.chain : null); HI.row = row; }
}
// a touch shows in the same frame as it sounds: the crosshair or the hand cursor pulses
function tap() { if (TEST) return; duck(); const st = $('stage'); st.classList.remove('tap'); void st.offsetWidth; st.classList.add('tap'); }

// ---------- input ----------
if (!TEST) {
  const stage = $('stage'), start = $('start');
  let started = false, rmb = false, rmbMoved = 0, lockFailed = false, lastX = 0, lastY = 0;
  const resize = () => { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  window.addEventListener('resize', resize); resize();
  $('keys').addEventListener('click', e => { e.stopPropagation(); $('keys').classList.toggle('hide'); keysHtml(); });
  // raw mouse where the browser offers it (no OS acceleration), plain lock otherwise; give up only if it never worked
  let everLocked = false, lockLost = 0;
  const lockFail = () => { if (!everLocked) { lockFailed = true; stage.classList.add('free'); } };
  const tryLock = () => {
    if (lockFailed || !canvas.requestPointerLock || S.panel || ledgerOpen() || locked) return;
    const plain = () => { try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(lockFail); } catch (e) { lockFail(); } };
    try { const p = canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(e => { if (e && e.name === 'NotSupportedError') plain(); else lockFail(); }); } catch (e) { plain(); }
  };
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; WORK.on = !!S.mode; WORK.rmb = false; ZH.held = false; if (locked) everLocked = true; else lockLost = performance.now(); stage.classList.toggle('work', workMode()); stage.classList.toggle('locked', locked); if (!locked) { release(); S.scope = false; Object.keys(keys).forEach(k => keys[k] = false); } });
  document.addEventListener('pointerlockerror', lockFail); relock = tryLock;
  $('go').addEventListener('click', e => { e.stopPropagation(); { const r = document.querySelector && document.querySelector('#track input:checked'); if (r && r.value !== S.course.track) { S.course.track = r.value; LESSONS = TRACKS[r.value]; } } audioInit(); started = true; start.classList.add('gone'); if (stage.scrollIntoView) stage.scrollIntoView({ block: 'nearest' }); tryLock(); mark('goal', 'bins', 'range', 'ship', 'pass', 'course', 'cards'); say(`Урок 1: ${LESSONS[0].title}. Слева от входа — материал, за ним станки. Карточка курса справа подскажет каждый шаг.`); });
  const setMouse = e => { const r = canvas.getBoundingClientRect(); mouse.x = (e.clientX - r.left) / r.width * 2 - 1; mouse.y = -(e.clientY - r.top) / r.height * 2 + 1; };
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('mousedown', e => {
    if (!started) return; if (heroOn() && (e.code === 'Escape' || e.code === 'Space' || e.code === 'KeyE')) { heroEnd(); e.preventDefault(); return; } audioInit(); if (!locked) setMouse(e);
    if (S.panel) return;
    if (e.button === 2) {
      if (S.mode) { const id = pick(); if (id && id.startsWith('screw:')) return benchPress(id, e.shiftKey, -1); }
      if (locked && !S.mode && handWeapon() && handWeapon().w.parts.optic) { S.scope = true; return; }
      // v4 (Alex): at the bench the right button switches between the free cursor and turning the head, one press each way
      if (locked && S.mode) { setWork(!WORK.on); if (!WORK.on) say('Обзор головой: мышь поворачивает взгляд. ПКМ — снова курсор.'); return; }
      if (locked) { WORK.rmb = true; if (!WORK.on) { mouse.x = AIM.x; mouse.y = AIM.y; } stage.classList.add('work'); return; }
      rmb = true; rmbMoved = 0; lastX = e.clientX; lastY = e.clientY; return;
    }
    if (e.button !== 0) return;
    // the first click takes the mouse for the view (at the bench too); it does not press anything
    if (!locked && !lockFailed) { tryLock(); return; }
    if (workMode() && domClick()) { tap(); return; }
    tap();
    press(S.mode ? pick() : locked || (handWeapon() && inBooth()) ? focusId : pick(), e.shiftKey);
  });
  window.addEventListener('mouseup', e => { if (e.button === 2) { rmb = false; if (WORK.rmb) { WORK.rmb = false; if (!WORK.on) mouse.x = AIM.x, mouse.y = AIM.y; stage.classList.toggle('work', workMode()); } if (S.scope && locked) S.scope = false; if (S.hold) release(); } if (e.button === 0) release(); });
  window.addEventListener('mousemove', e => {
    if (locked) { const dx = clamp(e.movementX, -300, 300), dy = clamp(e.movementY, -300, 300); if (workMode()) { cursorBy(dx, dy); domHover(); } else if (S.mode) benchLook(dx, dy); else walkLook(dx, dy); return; }
    setMouse(e);
    if (rmb) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY; rmbMoved += Math.abs(dx) + Math.abs(dy);
      if (S.mode) { BV.yaw -= dx * .006; BV.yawT = undefined; BV.yawUser = true; BV.pitch0 = undefined; BV.pitch = clamp(BV.pitch + dy * .005, -.2, 1.45); }
      else { P.yaw -= dx * .004; P.pitch = clamp(P.pitch - dy * .004, -1.35, 1.35); }
    }
  });
  // The wheel never scrolls the page while playing: a panel scrolls itself until its end, then the wheel stops at the stage.
  // On the bench it moves the camera closer, in the shop it switches the scope on a weapon with an optic.
  stage.addEventListener('wheel', e => {
    if (!started) return;
    const box = e.target && e.target.closest ? e.target.closest('.course,.bench,.mpanel,.ledger') : null;
    if (box && box.scrollHeight > box.clientHeight + 1 && (e.deltaY < 0 ? box.scrollTop > 0 : box.scrollTop + box.clientHeight < box.scrollHeight - 1)) return;
    e.preventDefault();
    if (box || S.panel) return;
    if (!S.mode) { const hw = handWeapon(); if (hw && hw.w.parts.optic) S.scope = e.deltaY < 0; return; }
    if (ZH.held) { ZH.lv = clamp(ZH.lv * (e.deltaY < 0 ? 1.15 : 1 / 1.15), 1.5, 6); return; }
    if (S.mode === 'hand') return wheelZoom(e.deltaY < 0 ? 1.18 : 1 / 1.18);
    BV.zoom = clamp(BV.zoom * (e.deltaY > 0 ? 1.1 : .9), .3, 3);
  }, { passive: false });
  window.addEventListener('keydown', e => {
    if (!started) return; if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.code)) e.preventDefault();
    if (e.code === 'KeyJ' && !e.repeat) { toggleLedger(); return; }
    if (ledgerOpen() && e.code === 'Escape') { toggleLedger(false); return; }
    if (S.panel) { if (e.code === 'Escape') hideMachinePanel(); return; }
    if (S.mode) {
      if (e.repeat) return;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') swivel(1); if (e.code === 'KeyD' || e.code === 'ArrowRight') swivel(-1);
      if (e.code === 'KeyW' || e.code === 'ArrowUp') BV.pitch = clamp(BV.pitch + .15, -.2, 1.45); if (e.code === 'KeyS' || e.code === 'ArrowDown') BV.pitch = clamp(BV.pitch - .15, -.2, 1.45);
      // Tab: the hand cursor on and off (or takes the mouse back after Esc). Q leaves the bench; Esc too, unless that
      // same Esc only gave the mouse back to the browser
      if (e.code === 'Tab') { if (locked) setWork(!WORK.on); else tryLock(); }
      if (e.code === 'KeyQ' || (e.code === 'Escape' && !locked && performance.now() - lockLost > 400)) exitBench();
      if (e.code === 'KeyZ') zoomStart();
      if (e.code === 'KeyC') { BV.zw = 1; BV.hy = 0; BV.hp = 0; BV.yawUser = false; BV.pitch0 = undefined; pickYaw(false); }
      if (e.code === 'KeyE' || e.code === 'Space') takeOff();
      if (e.code === 'KeyX') quickStrip();
      if (e.code === 'KeyH') showExample(!S.example);
      if (e.code === 'KeyV') toggleExplode();
      if (e.code === 'KeyP') togglePip();
      if (e.code === 'KeyK' || e.key === '?') { $('keys').classList.toggle('hide'); keysHtml(); }
      return;
    }
    keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'KeyQ') returnHand();
    if (e.code === 'Tab' && locked) setWork(!WORK.on);
    if (e.code === 'KeyR') reload();
    if (e.code === 'KeyZ') S.scope = !S.scope && !!(handWeapon() && handWeapon().w.parts.optic);
    if (e.code === 'KeyP') togglePip();
    if (e.code === 'KeyH') { S.example = !S.example; say(S.example ? 'Пример покажется на гнёздах, когда подойдёшь к верстаку.' : 'Пример скрыт.'); }
    if (e.code === 'KeyK' || e.key === '?') { $('keys').classList.toggle('hide'); keysHtml(); }
    if (e.code === 'KeyF' && !locked) press(pick(), e.shiftKey);
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'KeyZ') { ZH.held = false; ZH.ty = null; } if (e.code === 'KeyF') release(); });
  window.addEventListener('blur', () => { Object.keys(keys).forEach(k => keys[k] = false); release(); });
  // passports and the shop journal live in the game now (J), the docs are a separate page
  $('ledgerBtn').addEventListener('click', e => { e.stopPropagation(); toggleLedger(); });
  $('tierBtn').addEventListener('click', e => { e.stopPropagation(); setTier(BENCH.tier === 'center' ? 'frontier' : 'center'); });
  $('ledgerX').addEventListener('click', e => { e.stopPropagation(); toggleLedger(false); });
  $('all').addEventListener('change', e => { S.allOpen = e.target.checked; mark('course', 'cards', 'goal'); say(S.allOpen ? 'Всё открыто: станки, модули, стапель. Курс идёт дальше, но не держит.' : 'Детали снова открываются по курсу.'); });
  $('nopip').addEventListener('change', e => { S.pip = !e.target.checked; pipShown = 'x'; });
  $('bench').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.b; if (k === 'off') takeOff(); if (k === 'strip') quickStrip(); if (k === 'model') stripModel(); if (k === 'ex') showExample(!S.example); if (k === 'xp') toggleExplode(); if (k === 'exit') exitBench(); });
  $('bench').addEventListener('mouseover', e => { const r = e.target.closest('.ch[data-chain]'); hoverChain(r ? r.dataset.chain : null); HI.row = r; });
  $('bench').addEventListener('mouseleave', () => { hoverChain(null); HI.row = null; });
  $('bench').addEventListener('change', e => { const k = e.target.dataset.l; if (!k) return; setLogic(k, k === 'auto' ? e.target.checked : +e.target.value); });
  $('course').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.c; if (k === 'min') { S.courseMin = !S.courseMin; courseHtml(); } if (k === 'ex') { if (S.mode) showExample(!S.example); else { S.example = !S.example; courseHtml(); } } if (k === 'skip') skipLesson(); if (k && k.startsWith('track:')) { setTrack(k.slice(6)); courseHtml(); } });
  $('mpanel').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !S.panel) return; const pn = S.panel, sc = MACHINES[pn.mid].scale;
    if (b.dataset.t) { pn.type = b.dataset.t; pn.p = defaultParams(pn.type, sc); sfx('detent'); showMachinePanel(); }
    if (b.dataset.o) { const [k, v] = b.dataset.o.split(':'); pn.p[k] = +v; sfx('detent'); showMachinePanel(); }
    if (b.dataset.go) runMachine(pn.mid, pn.type, pn.p);
    if (b.dataset.x) hideMachinePanel();
  });
  $('mpanel').addEventListener('input', e => { const k = e.target.dataset.r; if (!k || !S.panel) return; S.panel.p[k] = +e.target.value; sfx('tick', .3 + e.target.value / e.target.max * .6); mpanelPreview(); });
}
let ledgerShown = false;
function ledgerOpen() { return ledgerShown; }
function toggleLedger(on) {
  ledgerShown = on === undefined ? !ledgerShown : !!on; if (TEST) return;
  $('ledger').classList.toggle('show', ledgerShown); $('ledgerBtn').classList.toggle('on', ledgerShown);
  if (ledgerShown) { passportsHtml(); if (document.pointerLockElement) document.exitPointerLock(); }
}
function togglePip() { S.pip = !S.pip; pipShown = 'x'; if (!TEST) $('nopip').checked = !S.pip; say(S.pip ? 'Картинка в картинке включена.' : 'Картинка в картинке выключена.'); }
// showExample from the course card outside the bench applies when the bench opens
const _enterBench = enterBench;
// with no pointer lock, aim through the cursor
function fwdFree() { if (locked || TEST || S.mode) return fwd(); pickRay.setFromCamera(new T.Vector2(mouse.x, mouse.y), camera); return pickRay.ray.direction.clone(); }

// ---------- boot ----------
camera.position.set(P.x, 1.66, P.z);
scene.updateMatrixWorld(true);
boards.forEach(b => b.userData.redraw());
batchStatics();
mark('goal', 'pass', 'course');
let last = 0;
function frame(t) {
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; update(dt);
  if (S.mode && S.example && !ghostG) showExample(true);
  if (heroOn()) renderer.render(heroScene, heroCam); else { renderer.render(scene, camera); renderPips(); } drawCallout(); requestAnimationFrame(frame);
}
if (!TEST) { $('loading').remove(); requestAnimationFrame(frame); }

// ---------- test hooks (node, no renderer) ----------
window.__SLICE = {
  toggleExplode, setTrack, TRACKS, BAY, onStand, bayMount, bayBack, benchMed, lessonNow: () => lesson(), LOOK, S, P: P, CRB, SHIP_STANDING, shipStandAct, osbPress, revertBuild, REV, MFD, mfdRegion, passportMeta, passportsHtml, setTier, selectSocket, rackGap: () => rackGap(), rackGhostNow: () => rackGhostFor, rackLit: () => BENCH.rows.filter(r => r.strip.material === ROW_LIT).map(r => r.role), drawerAct, rackHover, rowsFor, camera, scene, pick, STRIP, stripModel, MODELS, ARMS, armsReport, armTake, armRelease, BENCH, STANDING, standAct, layoutTray, benchFramePts, roleOf, focus: () => focusId, mouse, machines, crane, LESSONS, act, press, release, update, goal, describe, inBooth, returnHand, compute, lesson, lessonStep, predictLine, stepOk, firstOpen,
  takeBin, takeShelf, takeHeavyStd, runMachine, openMachine, takeMachinePart, benchAct, bufferAct, enterBench, exitBench, benchClickTray, installTo, benchClickPart,
  portClick, cableClick, setLogic, takeOff, quickStrip, trigDown, trigUp, reload, proofAct, proofFire, stampAct, pultAct, rackAct, scrapAct, showExample, swivel, skipLesson, ledgerOpen, toggleLedger,
  tick(sec, step = 1 / 30) { for (let t = 0; t < sec; t += step) update(step); },
  // hold the driver on a screw for sec seconds, then let go (dir -1 unscrews)
  torque(uid, i, sec, dir = 1) { screwPress(uid, i, dir, false); for (let t = 0; t < sec; t += 1 / 60) update(1 / 60); if (S.hold) release(); },
  aim(x, y, z) { const dx = x - P.x, dy = y - 1.66, dz = z - P.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(dy, Math.hypot(dx, dz)); update(0); },
  go(x, z) { P.x = x; P.z = z; update(0); },
  fwdFree, walkFree: free, keysDown: keys, BV, TABLE, tableShape, tableObstacles, tableHit, obbHit, obbOf, BATCH, portGlow, rebuildCables, hoverChain: k => { hoverChain(k); HI.row = k && typeof document !== 'undefined' ? document.querySelector(`.ch[data-chain="${k}"]`) : null; }, HI, holdFor, heroTarget: () => HERO.obj, heroCam, heroEnd, HERO, weaponBox, freeZone, freeZones, weaponPts, fitPoints, camDir, explodeReport, proofLook,
  // the operator's place behind the blast shield, looking through the slit at the chamber door
  standAtDesk() { const dx = PC.x - PCD.x, dz = (PC.z - .62) - PCD.z, l = Math.hypot(dx, dz); P.x = PCD.x - dx / l * 1.15; P.z = PCD.z - dz / l * 1.15; P.yaw = Math.atan2(-dx, -dz); P.pitch = -.2; update(0); },
};
}
