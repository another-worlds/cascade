// The two screens of the prison's story: the convict's desk with its stall
// (kind `prison`) and the Garrison's register (kind `registry`), where a
// record is erased by hand: the key sits in the port, the hand holds the
// signal in a moving band for the seconds that the core counts.
import {COL} from '../../ui/panel.mjs';

export const mmss = (s) => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };
const GUARD = '#8fb7ff';

export function addScreens(R, P) {
  const D = R.data.prison, S = () => R.st.prison ?? {};

  // ----- the convict's desk
  const buy = (w) => R.act('prison_kiosk', {thing: w.thing}, null, 2.8, {quiet: true});
  function stall(ui, x, y, w, live) {
    ui.text('Ларёк', x, y + 36, 40, COL.dim, {weight: 700});
    D.kiosk.forEach((q, i) => {
      ui.button({id: `buy_${q.thing}`, x, y: y + 62 + i * 98, w, h: 86, text: q.name, right: `+${mmss(q.s)}`, rightColor: COL.amber, size: 38, disabled: !live, hint: `${q.name}: срок +${mmss(q.s)}`, onPress: () => { const r = buy(q); if (r.ok) R.screens.note(P.at(), `${q.name} выдано. Срок +${mmss(q.s)}`, true); return r; }});
    });
    ui.text('Плата — секунды срока', x, y + 62 + D.kiosk.length * 98 + 34, 32, COL.faint, {weight: 500, max: w});
  }
  /** The ring of the sentence: what is left of it, what work took off. */
  function ring(ui, x, y, r, s) {
    const c = ui.ctx, a0 = -Math.PI / 2, T = Math.PI * 2, all = Math.max(1, s.sentence_s), left = Math.min(1, s.left_s / all), work = Math.min(1 - left, s.merits / all);
    const arc = (a, b, col) => { if (b - a < 0.004) return; c.strokeStyle = col; c.lineWidth = 30; c.beginPath(); c.arc(x, y, r, a0 + a * T, a0 + b * T); c.stroke(); };
    arc(0, 1, '#16262e'); arc(0, left, COL.orange); arc(left, left + work, COL.green);
    ui.text(mmss(s.left_s), x, y + 26, 108, COL.text, {align: 'center', weight: 700});
    ui.text(s.phase === 'served' ? 'срок вышел' : 'осталось', x, y + 72, 32, COL.dim, {align: 'center'});
  }
  R.screen('prison', {
    title: (t) => (t.id === 'prison_vend' ? 'Ларёк «Тишины»' : 'Стол заключённого'),
    reach: 2.8,
    build(ui, t) {
      const s = S(), held = s.phase === 'held';
      P.at(t);
      if (s.phase === 'none' || s.phase === 'escaped') {
        ui.text('Нет дела', 60, 300, 84, COL.dim, {weight: 700});
        ui.wrap('Терминал читает жетон заключённого. У вас его нет.', 60, 390, 1100, 42, COL.faint);
        return;
      }
      if (t.id === 'prison_vend') { stall(ui, 60, 130, 720, held); ring(ui, 1010, 330, 170, s); ui.text('Кусок руды  −1:00', 1010, 600, 38, COL.green, {align: 'center'}); ui.text('Дальняя жила  −2:30', 1010, 652, 38, COL.green, {align: 'center'}); return; }
      ring(ui, 240, 345, 170, s);
      ui.text(`Снято работой ${mmss(s.merits)}`, 240, 590, 38, COL.green, {align: 'center'});
      if (s.last && s.last.t !== undefined) { const d = R.st.t - s.last.t; if (d < 90) ui.text(`${s.last.s < 0 ? '−' : '+'}${mmss(Math.abs(s.last.s))} · ${s.last.why}`, 240, 640, 30, s.last.s < 0 ? COL.green : COL.amber, {align: 'center', max: 430}); }
      const x = 480;
      ui.text('Работа', x, 166, 40, COL.dim, {weight: 700});
      const rows = [['Кусок руды в бункер', `−${mmss(D.merit.near_s)}`, 'забой, за столовой'], ['Кусок дальней жилы', `−${mmss(D.merit.far_s)}`, 'за шлюзом, без воздуха'], [s.mend?.runs ? `Воздушная машина работает ${mmss(s.mend.left_s)}` : 'Завести воздушную машину', `−${mmss(D.mend.merit_s)}`, 'конец забоя']];
      rows.forEach(([a, b, c], i) => { const y = 192 + i * 108; ui.rect(x, y, 392, 98, COL.panel, 8); ui.text(a, x + 18, y + 42, 30, COL.text, {max: 262}); ui.text(b, x + 376, y + 42, 34, COL.green, {align: 'right', weight: 700}); ui.text(c, x + 18, y + 80, 26, COL.dim, {weight: 500, max: 356}); });
      // The day by the clock: the meal, the count.
      const d = s.day, row = (y, what, on, wait, more) => { ui.text(what, x, y, 30, on ? COL.text : COL.dim, {weight: 600}); ui.text(on ? `ещё ${mmss(d.left_s)}` : `через ${mmss(wait)}`, x + 392, y, 30, on ? COL.green : COL.faint, {align: 'right', weight: 600}); if (more) ui.text(more, x + 190, y, 30, COL.green, {align: 'center', weight: 700}); };
      if (d) { row(556, 'Обед', d.now === 'meal', d.meal_s); row(598, 'Поверка', d.now === 'count', d.count_s, `−${mmss(D.day.count.merit_s)}`); }
      if (s.caught) ui.text(`Поимок ${s.caught}`, 240, 690, 30, COL.red, {align: 'center', weight: 600});
      ui.wrap(s.phase === 'served' ? 'Вещи выдают в приёмной. Двери открыты до ворот.' : 'Бур стоит у входа в забой. Срок идёт только в зоне.', x, 648, 392, 30, COL.dim);
      stall(ui, 910, 130, 330, held);
    },
  });

  // ----- the register
  const wheelK = {v: 0};
  R.screen('registry', {
    title: 'Реестр Гарнизона · служебный вход',
    reach: 2.8,
    build(ui, t) {
      const s = S(), h = s.hack, chip = P.chip(), list = s.records ?? [];
      P.at(t);
      if (h) { hack(ui, h); return; }
      if (!chip) {
        ui.text('Нет ключа', 60, 250, 84, COL.amber, {weight: 700});
        ui.wrap('Порт пуст. «Ключ реестра» вставляют в щель под экраном. Он лежит в ящике рядом или у того, кто продаёт такие вещи.', 60, 330, 1140, 42, COL.dim);
        port(ui, false); return;
      }
      port(ui, true);
      if (!list.length) {
        ui.text('Записей нет', 60, 270, 92, COL.green, {weight: 700});
        ui.wrap(s.erased ? 'Дело закрыто: такого человека в розыске нет.' : 'На вас ничего не числится.', 60, 350, 1140, 42, COL.dim);
        return;
      }
      ui.text(`Записи на вас: ${list.length}`, 60, 166, 42, COL.dim, {weight: 700});
      list.slice(0, 5).forEach((r, i) => ui.button({id: `erase_${i}`, x: 60, y: 196 + i * 92, w: 1160, h: 82, text: r.what, right: 'стереть', rightColor: COL.cyan, size: 38, accent: true, hint: `стереть: ${r.what}`, onPress: () => { const q = R.act('prison_hack', {id: r.id}, null, 2.8, {quiet: true}); if (q.ok) { P.hackFrom = R.g.t; wheelK.v = 0; } return q; }}));
    },
  });
  function port(ui, on) {
    ui.rect(60, 690, 330, 64, COL.panel, 8); ui.rect(76, 708, 60, 28, on ? COL.green : '#20303a', 5);
    ui.text(on ? 'Ключ в порту' : 'Порт пуст', 156, 733, 34, on ? COL.green : COL.faint);
    ui.text('Гарнизон Мантии · копия реестра', 1220, 733, 30, COL.faint, {align: 'right', weight: 500});
  }
  /** The band moves; the bright line is the hand. The bar fills while the line is in the band. */
  function hack(ui, h) {
    const x0 = 80, w = ui.w - 160, y = 300, hh = 190, [m, bw] = h.band, k = P.knob ?? h.knob, inside = Math.abs(k - m) < bw / 2;
    ui.text(h.what, 60, 168, 44, COL.text, {weight: 700, max: 1160});
    ui.text('Держите E и ведите взгляд за полосой', 60, 226, 38, COL.dim);
    ui.rect(x0, y, w, hh, '#0a1a22', 10);
    const c = ui.ctx;
    // The noise of the line, calm inside the band.
    c.strokeStyle = '#1f4452'; c.lineWidth = 3; c.beginPath();
    for (let i = 0; i <= 160; i++) { const u = i / 160, d = Math.abs(u - m) / (bw / 2), a = d < 1 ? 0.12 : 0.62; const v = Math.sin(i * 1.9 + ui.t * 21) * 0.5 + Math.sin(i * 0.7 - ui.t * 13) * 0.5; c[i ? 'lineTo' : 'moveTo'](x0 + u * w, y + hh / 2 + v * a * hh * 0.42); }
    c.stroke();
    ui.rect(x0 + (m - bw / 2) * w, y, bw * w, hh, inside ? 'rgba(95,224,138,0.30)' : 'rgba(79,214,255,0.20)', 8);
    ui.frame(x0 + (m - bw / 2) * w, y, bw * w, hh, inside ? COL.green : COL.cyan, 4, 8);
    ui.rect(x0 + k * w - 5, y - 16, 10, hh + 32, inside ? '#eafff2' : COL.amber, 5);
    ui.bar(x0, y + hh + 52, w, 40, h.k, inside ? COL.green : COL.amber);
    ui.text(`${Math.round(h.k * 100)} %`, x0 + w, y + hh + 142, 46, inside ? COL.green : COL.amber, {align: 'right', weight: 700});
    ui.text(inside ? 'Переписывает' : 'Сигнал уходит', x0, y + hh + 142, 46, inside ? COL.green : COL.amber, {weight: 700});
  }
  return {wheelK, GUARD};
}
