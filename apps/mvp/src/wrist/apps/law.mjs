// «Допуск»: standing with every organisation on one scale from enemy to face
// of the company, and the law: wanted, fine, records, sentence.
import {C, T, icon, alpha, credits, span, ago, plural, cap1} from '../style.mjs';

/** What the next rank opens, when the data does not say it itself. */
const GIVES = {
  kupol: ['вода и еда по цене жильца', 'дела совета', 'доступ к складу посёлка', 'слово за вас в суде'],
  pereval: ['наряды на рейсы', 'грузовик без залога', 'цены для своих', 'склад узла'],
  garrison: ['проверка документов без обыска', 'место в конвое', 'броневик в аренду', 'доступ в «Кордон»'],
  free: ['место у костра и в забое', 'редкие кристаллы на обмен', 'тайные тропы на карте', 'доля в жиле'],
  rust: ['вас не трогают на дороге', 'скупка краденого', 'взлом реестра', 'место в банде'],
};
const CRIME = {theft: 'Кража', assault: 'Нападение', kill: 'Убийство', trespass: 'Проход в закрытую зону', hijack: 'Угон', damage: 'Порча имущества', escape: 'Побег', weapon: 'Оружие в руках', contraband: 'Контрабанда'};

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

  function org(ui, o, x, y, w, h) {
    const on = sel === o.id, hv = ui.hot({id: `org:${o.id}`, x, y, w, h, onPress: () => { sel = on ? null : o.id; X.sfx('select'); X.dirty(); }, hint: o.name});
    ui.rect(x, y, w, h, on ? C.cyanSoft : hv ? C.card2 : C.card, 14); ui.frame(x, y, w, h, on ? C.cyanLine : C.hair, 1.5, 14);
    ui.rect(x, y + 18, 6, h - 36, o.color, 3);
    ui.field(x, y, w, h, () => {
      const col = o.n < -50 ? C.red : o.n >= 50 ? C.green : C.soft;
      const rw = ui.text(cap1(o.rank), x + w - 26, y + 44, T.s, col, {align: 'right', weight: 650, max: w * 0.45});
      ui.text(o.name, x + 30, y + 44, T.s, C.text, {weight: 650, max: w - rw - 90});
      scale(ui, o, x + 30, y + 68, w - 56);
      const nw = ui.text(`${o.n > 0 ? '+' : o.n < 0 ? '−' : ''}${Math.abs(o.n)}`, x + w - 26, y + 122, T.xs, col, {align: 'right', weight: 600}) + 20;
      const gives = (o.gives ?? GIVES[o.id] ?? [])[Math.max(0, o.step - 2)];
      if (o.wanted > 0) ui.text(`Вас ищут${'!'.repeat(o.wanted)}`, x + 30, y + 122, T.xs, C.red, {weight: 650});
      else if (o.next) ui.text(`До «${o.next.name}» ${Math.max(1, o.next.from - o.n)}${gives && o.step >= 2 ? `: ${gives}` : ''}`, x + 30, y + 122, T.xs, C.dim, {weight: 500, max: w - 56 - nw});
      else ui.text('Выше некуда', x + 30, y + 122, T.xs, C.green, {weight: 550});
    });
  }

  function legal(ui, x, y, w, h) {
    const l = m.law(), bad = l.status !== 'free' || l.wanted;
    const word = {free: l.wanted ? 'В розыске' : 'Чист перед законом', wanted: 'В розыске', arrest: 'Арест', transport: 'Этап на каторгу', prison: 'Под стражей', escaped: 'Беглец'}[l.status] ?? l.status;
    const h1 = 236;
    X.card(ui, {x, y, w, h: h1, tint: bad ? C.red : null});
    ui.field(x, y, w, h1, () => {
      icon(ui.ctx, bad ? 'warn' : 'law', x + 54, y + 62, 62, bad ? C.red : C.green, 1.6);
      ui.text(word, x + 102, y + 58, T.l, bad ? C.red : C.text, {weight: 650, max: w - 126});
      ui.text(l.wanted ? m.org(l.wanted.org).name : l.status === 'prison' ? 'Каторга «Тишина»' : 'Записей в розыске нет', x + 102, y + 98, T.xs, C.soft, {weight: 500, max: w - 126});
      if (l.wanted) for (let i = 0; i < 3; i++) { ui.rect(x + 28 + i * 66, y + 128, 56, 12, i < l.wanted.level ? C.red : C.track, 5); }
      if (l.status === 'prison' && l.sentence > 0) {
        ui.bar(x + 28, y + 134, w - 56, 14, 1 - l.left / l.sentence, C.amber, C.track);
        ui.text(`Осталось ${span(l.left)} из ${span(l.sentence)}`, x + 28, y + 194, T.s, C.text, {weight: 600, max: w - 56});
      } else if (l.fine > 0) {
        ui.text('Штраф', x + 28, y + 196, T.xs, C.dim, {weight: 500}); ui.text(credits(l.fine), x + 130, y + 197, T.m, C.amber, {weight: 650});
      } else ui.text(bad ? 'Скройтесь от свидетелей: след остывает.' : 'Штрафов нет.', x + 28, y + 196, T.xs, C.soft, {weight: 500, max: w - 56});
    });
    if (l.fine > 0) { const law = lawDesk(); if (law) X.button(ui, {id: 'law:desk', x: x + w - 262, y: y + h1 - 74, w: 238, h: 52, text: 'Где оплатить', icon: 'map', onPress: () => X.go('map', {target: law})}); }
    const y2 = y + h1 + 18, h2 = h - h1 - 18, list = l.crimes;
    const top = X.card(ui, {x, y: y2, w, h: h2, title: 'Записи', icon: 'tasks', right: list.length ? String(list.length) : null});
    if (!list.length) ui.wrap('Пусто. Сюда попадает то, что увидели свидетели или камеры.', x + 24, top + 30, w - 48, T.xs, C.dim, {weight: 500});
    ui.list('crimes', x + 10, top, w - 20, h2 - 80, list.slice().sort((a, b) => (b.t ?? 0) - (a.t ?? 0)), 88, (c, rx, ry, rw, rh) => {
      ui.rect(rx, ry + 3, rw, rh - 6, C.card, 10);
      icon(ui.ctx, c.paid || c.closed ? 'check' : 'warn', rx + 34, ry + rh / 2, 32, c.paid || c.closed ? C.green : C.amber, 2);
      ui.field(rx, ry, rw, rh, () => {
        const when = Number.isFinite(c.t) ? ago(m.t - c.t) : '', ww = when ? ui.text(when, rx + rw - 16, ry + 72, T.xs, C.dim, {align: 'right', weight: 500}) : 0;
        ui.text(c.how ? cap1(c.how) : CRIME[c.kind] ?? c.kind, rx + 64, ry + 37, T.xs, C.text, {weight: 600, max: rw - 80});
        ui.text(c.paid || c.closed ? 'закрыто' : c.seen === false ? 'никто не видел' : c.fine ? `штраф ${credits(c.fine)}` : c.org ? m.org(c.org).short : '', rx + 64, ry + 72, T.xs, C.dim, {weight: 500, max: rw - 96 - ww});
      });
    });
  }
  /** The nearest desk where a fine is paid: the garrison's own first (the raiders keep a stolen registry of the same kind). */
  function lawDesk() {
    let best = null, bd = Infinity;
    for (const [id, p] of Object.entries(m.places)) {
      if (id === 'raiders' || !m.g.frames[id]) continue;
      for (const t of p?.terminals ?? []) {
        if (t.kind !== 'law') continue;
        const q = m.resolve({place: id, spot: t.id, label: t.name}), d = q ? m.distTo(q) ?? 1e9 : Infinity;
        if (d < bd) { bd = d; best = q; }
      }
    }
    return best;
  }

  return {
    id: 'law', title: 'Допуск', icon: 'law',
    open() { X.dirty(); },
    draw(ui, b) {
      const list = m.ranks(), lw = 820, gap = 14, h = (b.h - gap * (list.length - 1)) / Math.max(1, list.length);
      list.forEach((o, i) => org(ui, o, b.x, b.y + i * (h + gap), lw, h));
      legal(ui, b.x + lw + 20, b.y, b.w - lw - 20, b.h);
    },
    sig: () => `${sel}|${m.ranks().map((o) => `${o.n}${o.wanted}`).join()}|${JSON.stringify(m.st.law ?? {}).length}|${Math.floor(m.t)}`,
    plural,
  };
}
