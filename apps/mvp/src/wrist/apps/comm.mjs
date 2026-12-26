// «Связь»: everything the band has heard, newest first: the district's
// events, people of the stories, payments, the ship. A message with a place
// can be shown on the map.
import {C, T, icon, tone, alpha, ago, clock, cap1, dist as fmt} from '../style.mjs';

const FILTERS = [['all', 'Всё', 'comm'], ['news', 'Округ', 'antenna'], ['task', 'Задания', 'tasks'], ['money', 'Счёт', 'credit'], ['ship', 'Судно', 'ship']];
const LEFT = 836, ROW = 98;

export function createCommApp(X) {
  const {m} = X;
  let filter = 'all', sel = null;

  const kindOf = (e) => (e.kind === 'money' ? 'money' : e.kind === 'ship' ? 'ship' : e.kind === 'task' || e.kind === 'say' ? 'task' : 'news');
  const shown = () => m.messages().filter((e) => filter === 'all' || kindOf(e) === filter);

  return {
    id: 'comm', title: 'Связь', icon: 'comm',
    badge: () => m.unread,
    open(o = {}) {
      if (o.filter) filter = o.filter;
      if (o.key) { filter = 'all'; sel = o.key; }
      const s = shown();
      if (!s.some((e) => e.key === sel)) sel = s[0]?.key ?? null;
      m.unread = 0; X.dirty();
    },
    release() { m.unread = 0; },
    draw(ui, b) {
      const ws = FILTERS.map(([, name]) => ui.measure(name, T.xs, 650) + 66), spare = (LEFT - 8 - ws.reduce((a, q) => a + q, 0)) / FILTERS.length;
      let tx = b.x;
      FILTERS.forEach(([id, name, ic], i) => {
        const on = id === filter, tw = ws[i] + spare, x = tx, hv = ui.hot({id: `comm:${id}`, x, y: b.y, w: tw - 8, h: 58, onPress: () => { filter = id; X.panel.resetScroll('comm'); X.sfx('select'); X.dirty(); }, hint: name});
        ui.rect(x, b.y, tw - 8, 58, on ? C.cyanSoft : hv ? C.card2 : C.card, 12);
        if (on) ui.rect(x + 14, b.y + 53, tw - 36, 4, C.cyan, 2);
        icon(ui.ctx, ic, x + 28, b.y + 28, 27, on ? C.cyan : C.dim, 2);
        ui.text(name, x + 48, b.y + 38, T.xs, on ? C.text : C.soft, {weight: on ? 650 : 550, max: tw - 52});
        tx += tw;
      });
      const list = shown(), y = b.y + 74, h = b.h - 74;
      if (!list.length) {
        X.card(ui, {x: b.x, y, w: LEFT - 8, h: 170});
        ui.text('Тихо', b.x + 32, y + 72, T.l, C.text, {weight: 650}); ui.text('Вести приходят с узлов округа, от людей и с вашего судна.', b.x + 32, y + 122, T.xs, C.soft, {weight: 450, max: LEFT - 72});
      }
      ui.list('comm', b.x, y, LEFT, h, list, ROW, (e, x, ry, w, rh) => {
        const on = e.key === sel, col = tone(e.tone), hv = ui.hot({id: `msg:${e.key}`, x, y: ry + 3, w: w - 8, h: rh - 6, onPress: () => { sel = e.key; X.sfx('select'); X.dirty(); }, hint: 'прочитать'});
        ui.rect(x, ry + 3, w - 8, rh - 6, on ? C.cyanSoft : hv ? C.card2 : C.card, 12);
        if (on) ui.rect(x, ry + 14, 5, rh - 28, C.cyan, 2);
        ui.rect(x + 20, ry + 20, 58, 58, alpha(e.tone === 'dim' ? '#8ba3af' : col, 0.14), 13); icon(ui.ctx, e.icon, x + 49, ry + 49, 36, col, 1.8);
        ui.field(x, ry, w - 8, rh, () => {
          const s = ago(m.t - e.t), sw = ui.text(s, x + w - 28, ry + 41, T.xs, C.dim, {align: 'right', weight: 500});
          ui.text(cap1(e.who), x + 96, ry + 41, T.xs, C.dim, {weight: 600, max: w - 150 - sw});
          ui.text(e.text, x + 96, ry + 77, T.s, C.text, {weight: 550, max: w - 128});
        });
      });
      // The message in full.
      const x = b.x + LEFT + 20, w = b.w - LEFT - 20, e = list.find((q) => q.key === sel) ?? list[0];
      if (!e) return;
      const col = tone(e.tone);
      X.card(ui, {x, y: b.y, w, h: b.h});
      ui.field(x, b.y, w, b.h, () => {
        ui.rect(x + 28, b.y + 28, 92, 92, alpha(e.tone === 'dim' ? '#8ba3af' : col, 0.14), 20); icon(ui.ctx, e.icon, x + 74, b.y + 74, 58, col, 1.6);
        ui.text(cap1(e.who), x + 144, b.y + 66, T.m, C.text, {weight: 650, max: w - 170});
        ui.text(`${m.t - e.t < 45 ? 'сейчас' : clock(e.t)}`, x + 144, b.y + 106, T.xs, C.dim, {weight: 500, max: w - 170});
        const hh = ui.wrap(e.text, x + 28, b.y + 176, w - 56, T.m, C.text, {weight: 500, lines: 9, lh: 1.32});
        let ly = b.y + 176 + hh + 6;
        const t = m.resolve(e.at);
        if (t) { const d = m.distTo(t); icon(ui.ctx, 'pin', x + 42, ly - 2, 30, C.cyan, 2); ui.text(`${t.name}${d !== null ? ` · ${fmt(d)}` : ''}`, x + 68, ly + 8, T.xs, C.soft, {weight: 550, max: w - 96}); ly += 50; }
        let by = b.y + b.h - 84;
        // The place on a small map, when there is room under the words.
        const room = by - (e.task ? 70 : 0) - 16 - ly;
        if (t?.xz && room > 150) X.dev.map.mini(ui, {x: x + 28, y: ly, w: w - 56, h: Math.min(room, 380)}, {at: t.xz, k: 0.13, mark: t.xz});
        if (t) { X.button(ui, {id: 'comm:map', x: x + 28, y: by, w: w - 56, h: 56, text: 'Показать на карте', icon: 'map', main: true, onPress: () => X.go('map', {target: t})}); by -= 70; }
        if (e.task) X.button(ui, {id: 'comm:task', x: x + 28, y: by, w: w - 56, h: 56, text: 'К заданию', icon: 'tasks', onPress: () => X.go('tasks', {id: e.task})});
      });
    },
    leadTo() { const l = shown(); return m.resolve((l.find((q) => q.key === sel) ?? l[0])?.at); },
    sig: () => `${filter}|${sel}|${m.feed.length}|${Math.floor(m.t / 5)}`,
  };
}
