// «Допуск»: standing with every organisation on one scale from enemy to face
// of the company, and the register: wanted, who is on the way, fines (paid
// from the band), records with their witnesses, the sentence. An organisation
// opened shows what its trust gives now and next, and who else watches it.
import {C, T, icon, alpha, credits, span, ago, cap1, plural} from '../style.mjs';

const WORD = {free: 'Претензий нет', wanted: 'В розыске', arrest: 'Арест', transport: 'Этап на каторгу', prison: 'Под стражей', escaped: 'Беглец'};
const STATE = {paid: ['оплачено', 'ok'], served: ['отбыто', 'ok'], erased: ['стёрто', 'ok'], worked: ['отработано', 'ok'], late: ['просрочен, вдвое', 'bad'], open: ['', 'warn']};
/** What the patrol does now, in words with its time or distance. */
const PATROL = {call: (p) => `Патруль едет: ${Number.isFinite(p.eta_s) ? span(p.eta_s) : 'в пути'}`, search: () => 'Патруль ищет вас рядом', order: (p) => `Приказ стоять: ${Math.ceil(p.left_s ?? 0)} с`, chase: () => 'Патруль гонится за вами', arrest: () => 'Вас задерживают', board: () => 'Садитесь в машину патруля', ride: (p) => `Везут на каторгу: ${Number.isFinite(p.eta_s) ? span(p.eta_s) : 'в пути'}`, gate: () => 'Вас ведут к воротам каторги', leave: () => 'Патруль уезжает'};

export function createLawApp(X) {
  const {m} = X;
  let sel = null;
  const span0 = 2000;

  function scale(ui, o, x, y, w) {
    const ranks = m.data.ranks ?? [], at = (n) => x + w * (Math.max(-1000, Math.min(1000, n)) + 1000) / span0;
    ranks.forEach((r, i) => {
      const a = at(r.from), b = i + 1 < ranks.length ? at(ranks[i + 1].from) : x + w, on = i === o.step;
      ui.rect(a + 1.5, y, b - a - 3, 14, on ? alpha(o.n < -50 ? C.red : C.cyan, 0.42) : C.track, 5);
    });
    const p = at(o.n);
    ui.rect(p - 3, y - 9, 6, 32, o.n < -50 ? C.red : C.cyan, 3);
  }
  const toneOf = (n) => (n < -50 ? C.red : n >= 50 ? C.green : C.soft);
  const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;

  function org(ui, o, x, y, w, h) {
    const on = sel === o.id, hv = ui.hot({id: `org:${o.id}`, x, y, w, h, onPress: () => { sel = on ? null : o.id; X.sfx('select'); X.dirty(); }, hint: o.name});
    ui.rect(x, y, w, h, on ? C.cyanSoft : hv ? C.card2 : C.card, 14); ui.frame(x, y, w, h, on ? C.cyanLine : C.hair, 1.5, 14);
    ui.rect(x, y + 18, 6, h - 36, o.color, 3);
    ui.field(x, y, w, h, () => {
      const col = toneOf(o.n), fresh = o.moved && m.t - o.moved.t < 240 ? o.moved : null;
      const rw = ui.text(cap1(o.rank), x + w - 26, y + 44, T.s, col, {align: 'right', weight: 650, max: w * 0.45});
      ui.text(o.name, x + 30, y + 44, T.s, C.text, {weight: 650, max: w - rw - 90});
      scale(ui, o, x + 30, y + 66, w - 56);
      const nw = ui.text(signed(o.n), x + w - 26, y + h - 14, T.xs, col, {align: 'right', weight: 600}) + 20, max = w - 56 - nw;
      if (o.wanted > 1) ui.text(`Вас ищут${'!'.repeat(o.wanted)}`, x + 30, y + h - 14, T.xs, C.red, {weight: 650});
      else if (o.way) ui.text(o.way.on ? `Отработка: ещё ${o.way.fine > 0 ? credits(o.way.fine) : `${o.way.need} доверия`}` : o.way.shut.length ? `Закрыто: ${o.way.shut[0]}` : `Штраф: ${o.way.back}`, x + 30, y + h - 14, T.xs, o.way.on ? C.cyan : C.amber, {weight: 600, max});
      else if (fresh) ui.text(`${signed(fresh.d)} · ${fresh.why}`, x + 30, y + h - 14, T.xs, fresh.d > 0 ? C.green : C.red, {weight: 550, max});
      else if (o.next) ui.text(`До «${o.next.name}» ещё ${Math.max(1, o.next.from - o.n)}`, x + 30, y + h - 14, T.xs, C.dim, {weight: 500, max});
      else ui.text('Выше некуда', x + 30, y + h - 14, T.xs, C.green, {weight: 550});
    });
  }

  /** One organisation in full. */
  function about(ui, o, x, y, w, h) {
    X.card(ui, {x, y, w, h, tint: o.n < -50 ? C.red : C.cyan});
    const px = x + 28, pw = w - 56;
    ui.field(x, y, w, h, () => {
      ui.rect(px, y + 28, 8, 62, o.color, 4);
      ui.text(o.name, px + 26, y + 52, T.m, C.text, {weight: 650, max: pw - 26});
      ui.text(`${cap1(o.rank)} · ${signed(o.n)}`, px + 26, y + 88, T.xs, toneOf(o.n), {weight: 600});
      let ly = y + 140;
      const part = (title, text, col = C.soft) => { if (!text) return; ui.text(title, px, ly, T.xs, C.dim, {weight: 600, max: pw}); ly += 14 + ui.wrap(cap1(text), px, ly + 38, pw, T.xs, col, {weight: 500, lines: 3, lh: 1.24}) + 28; };
      const way = o.way;
      if (way) {
        // What is shut because of it and what opens it again.
        if (way.shut.length) part('Закрыто', way.shut.join(', '), C.red);
        part(way.on ? 'Вы отрабатываете' : 'Как вернуть', way.back, way.on ? C.cyan : C.amber);
        if (!way.on && way.no) part('Отработать отсюда нельзя', way.no);
        if (o.moved) part(`Последнее · ${ago(m.t - o.moved.t)}`, `${signed(o.moved.d)}: ${o.moved.why}`, o.moved.d > 0 ? C.green : C.red);
      } else part('Сейчас', o.gives, C.text);
      if (o.next && !way) part(`Дальше: ${o.next.name}, ещё ${Math.max(1, o.next.from - o.n)}`, o.opens);
      if (o.moved && !way) part(`Последнее · ${ago(m.t - o.moved.t)}`, `${signed(o.moved.d)}: ${o.moved.why}`, o.moved.d > 0 ? C.green : C.red);
      const links = Object.entries(m.data.law?.links?.[o.id] ?? {}), good = links.filter(([, v]) => v > 0).map(([k]) => m.org(k).short), bad = links.filter(([, v]) => v < 0).map(([k]) => m.org(k).short);
      if (links.length && !way) part('Кто ещё это видит', [good.length ? `дела для них ценят: ${good.join(', ')}` : '', bad.length ? `не одобрят: ${bad.join(', ')}` : ''].filter(Boolean).join('; '));
      const nodes = m.nodes().filter((n) => n.org === o.id).map((n) => n.short);
      if (nodes.length && ly < y + h - 190) part(plural(nodes.length, 'Их узел', 'Их узлы', 'Их узлы'), nodes.join(', '));
      const job = m.tasks().find((t) => t.group === 'open' && t.org === o.id), by = y + h - 80, bw = job ? (pw - 12) * 0.62 : pw;
      if (way && (way.on || !way.no)) X.button(ui, {id: 'law:amends', x: px, y: by - 68, w: pw, h: 56, text: way.on ? 'Не отрабатывать' : way.fine > 0 ? `Отработать ${credits(way.fine)}` : 'Отработать доброе имя', icon: 'law', main: !way.on, danger: way.on, onPress: () => amends(o, way.on)});
      if (job) X.button(ui, {id: 'law:job', x: px, y: by, w: bw, h: 56, text: 'Работа для них', icon: 'tasks', main: true, onPress: () => X.go('tasks', {id: job.id})});
      X.button(ui, {id: 'law:close', x: job ? px + bw + 12 : px, y: by, w: job ? pw - bw - 12 : pw, h: 56, text: 'Реестр', onPress: () => { sel = null; X.sfx('select'); X.dirty(); }});
    });
  }

  /** What the law wants, and what can be done about it. */
  function legal(ui, x, y, w, h) {
    const l = m.law(), bad = l.status !== 'free' || !!l.wanted, held = ['arrest', 'transport', 'prison'].includes(l.status);
    // A small guilt is a fine that waits; from the second level on they look for the player.
    const due = l.status === 'free' && l.wanted?.level < 2, busy = Object.keys(m.st.law?.amends ?? {}).length > 0, tint = due ? C.amber : C.red;
    const word = due ? (busy ? 'Отработка' : 'Открытый штраф') : l.status === 'free' && l.wanted ? WORD.wanted : WORD[l.status] ?? cap1(l.status), pt = l.patrol && PATROL[l.patrol.state] ? PATROL[l.patrol.state](l.patrol) : null;
    const h1 = 262;
    X.card(ui, {x, y, w, h: h1, tint: bad ? tint : null});
    ui.field(x, y, w, h1, () => {
      icon(ui.ctx, bad ? 'warn' : 'law', x + 54, y + 62, 62, bad ? tint : C.green, 1.6);
      ui.text(word, x + 102, y + 58, T.l, bad ? tint : C.text, {weight: 650, max: w - 126});
      ui.text(pt ?? (l.status === 'prison' ? l.section || 'Каторга «Тишина»' : due ? 'патруль вас не ищет' : l.wanted ? m.org(l.wanted.org).name : 'Закон вас не ищет'), x + 102, y + 98, T.xs, pt ? C.amber : C.soft, {weight: pt ? 600 : 500, max: w - 126});
      if (l.report && !held) {
        // Somebody is calling it in right now: the seconds left to stop it.
        ui.text(`Вас сдают: ${l.report.witness}`, x + 28, y + 152, T.xs, C.amber, {weight: 600, max: w - 130}); ui.text(`${Math.ceil(l.report.left_s)} с`, x + w - 28, y + 152, T.xs, C.amber, {align: 'right', weight: 650});
        ui.bar(x + 28, y + 168, w - 56, 10, l.report.left_s / Math.max(1, l.report.total_s), C.amber, C.track);
      } else if (l.wanted && !held && !due) for (let i = 0; i < 3; i++) ui.rect(x + 28 + i * 66, y + 134, 56, 12, i < l.wanted.level ? C.red : C.track, 5);
      if (l.status === 'prison' && l.sentence > 0) {
        ui.bar(x + 28, y + 140, w - 56, 14, 1 - l.left / l.sentence, C.amber, C.track);
        ui.text(`Осталось ${span(l.left)} из ${span(l.sentence)}`, x + 28, y + 196, T.s, C.text, {weight: 600, max: w - 56});
        ui.text(l.merits ? `Заслуг за работу: ${l.merits}` : 'Работа в забое сокращает срок.', x + 28, y + 236, T.xs, C.soft, {weight: 500, max: w - 56});
      } else if (l.fine > 0) {
        const can = m.wallet >= l.fine && !held;
        // The sum over the two ways to close it: money or work.
        const calls = l.report && !held, sw = calls ? 0 : ui.text(credits(l.fine), x + w - 28, y + 152, T.m, C.amber, {align: 'right', weight: 650});
        if ((due || held) && !calls) ui.text(busy ? 'Осталось отработать или оплатить' : 'К оплате', x + 28, y + 152, T.xs, C.soft, {weight: 500, max: w - 76 - sw});
        const wo = m.ranks().find((q) => q.way?.fine > 0 && !q.way.on), half = (w - 56 - 14) / 2;
        if (wo && !held) X.button(ui, {id: 'law:work', x: x + 28, y: y + h1 - 78, w: half, h: 56, text: 'Отработать', onPress: () => { sel = wo.id; X.sfx('select'); X.dirty(); }});
        X.button(ui, {id: 'law:pay', x: x + 28 + half + 14, y: y + h1 - 78, w: half, h: 56, text: can ? 'Оплатить' : held ? 'под стражей' : `не хватает ${credits(l.fine - m.wallet)}`, icon: can ? 'credit' : null, main: can, disabled: !can, onPress: can ? () => pay() : null});
      } else ui.text(l.quiet > 0 ? `Ретранслятор молчит ещё ${span(l.quiet)}: не сдадут.` : bad ? 'Скройтесь из виду: след остывает.' : 'Штрафов нет.', x + 28, y + 226, T.xs, l.quiet > 0 ? C.green : C.soft, {weight: 500, max: w - 56});
    });
    const y2 = y + h1 + 18, h2 = h - h1 - 18, list = l.crimes;
    const top = X.card(ui, {x, y: y2, w, h: h2, title: 'Записи', icon: 'tasks', right: list.length ? String(list.length) : null});
    if (!list.length) ui.wrap('Пусто. Сюда попадает то, что увидели свидетели или камеры.', x + 24, top + 30, w - 48, T.xs, C.dim, {weight: 500});
    ui.list('crimes', x + 10, top, w - 20, h2 - 80, list.slice().sort((a, b) => (b.t ?? 0) - (a.t ?? 0)), 124, (c, rx, ry, rw, rh) => {
      const [said, tn] = STATE[c.status] ?? STATE[c.paid || c.closed ? 'paid' : 'open'], live = c.status === 'open' || c.status === 'late' || (!c.status && !c.paid), col = tn === 'ok' ? C.green : tn === 'bad' ? C.red : C.amber;
      ui.rect(rx, ry + 3, rw, rh - 6, C.card, 10); ui.rect(rx, ry + 16, 5, rh - 32, col, 2);
      ui.field(rx, ry, rw, rh, () => {
        const px = rx + 22, right = rx + rw - 16, ww = Number.isFinite(c.t) ? ui.text(ago(m.t - c.t), right, ry + 74, T.xs, C.dim, {align: 'right', weight: 500}) + 16 : 0;
        const fw = c.fine ? ui.text(credits(c.fine), right, ry + 37, T.xs, live ? C.amber : C.dim, {align: 'right', weight: 650}) + 16 : 0;
        ui.text(c.name ?? cap1(c.how ?? c.kind), px, ry + 37, T.xs, C.text, {weight: 600, max: rw - 38 - fw});
        const saw = c.witness ? `видел: ${c.witness}` : c.org ? m.org(c.org).short : '', room = rw - 38 - ww;
        ui.text(c.witness && ui.measure(saw, T.xs, 500) > room ? cap1(c.witness) : saw, px, ry + 74, T.xs, C.soft, {weight: 500, max: room, min: 28});
        const due = live && c.work ? 'отработка идёт' : live && Number.isFinite(c.due_t) ? `платить: ${span(c.due_t - m.t)}` : live && !c.fine ? 'только срок' : said;
        const dw = due ? ui.text(due, right, ry + 110, T.xs, col, {align: 'right', weight: 550}) + 16 : 0;
        ui.text(c.place_name || (c.org ? m.org(c.org).short : ''), px, ry + 110, T.xs, C.dim, {weight: 500, max: rw - 38 - dw});
      });
    });
  }
  /** Work for them instead of paying, or for a good name; or no more of it. */
  function amends(o, quit) {
    const r = X.act('law_amends', {org: o.id, wrist: true, ...(quit ? {quit: true} : {})});
    if (!r?.ok) return;
    if (!quit) { m.tracked = `amends:${o.id}`; m.autoKey = null; }
    X.toast(quit ? 'Отработка снята' : `Договор: ${o.short}`, quit ? 'срок оплаты снова идёт' : 'браслет ведёт к их работе');
    X.dirty();
  }
  /** Fines are paid from the band itself; the money goes to those who were wronged. */
  function pay() {
    const r = X.act('law_pay', {});
    if (r?.ok) X.toast(`Оплачено: ${credits(r.credits ?? 0)}`, 'записи закрыты');
  }

  return {
    id: 'law', title: 'Допуск', icon: 'law', tellsLaw: true,
    badge: () => (m.law().fine > 0 ? 1 : 0),
    open(o = {}) { if (!o.keep) sel = null; X.dirty(); },
    draw(ui, b) {
      const list = m.ranks(), lw = 820, gap = 14, h = (b.h - gap * (list.length - 1)) / Math.max(1, list.length), o = list.find((q) => q.id === sel);
      list.forEach((q, i) => org(ui, q, b.x, b.y + i * (h + gap), lw, h));
      if (o) about(ui, o, b.x + lw + 20, b.y, b.w - lw - 20, b.h); else legal(ui, b.x + lw + 20, b.y, b.w - lw - 20, b.h);
    },
    back() { if (sel) { sel = null; X.dirty(); return true; } return false; },
    sig: () => `${sel}|${m.ranks().map((o) => `${o.n}${o.wanted}`).join()}|${JSON.stringify(m.st.law ?? {}).length}|${Math.floor(m.t * (m.law().report ? 4 : 1))}`,
  };
}
