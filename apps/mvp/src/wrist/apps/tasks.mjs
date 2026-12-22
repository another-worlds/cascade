// «Задания»: the stories, the jobs of the network, the freight contracts and
// what the hands are busy with now, in one list by state; on the right the
// chosen one with its steps, pay and the way to its place.
import {C, T, icon, dist as fmt, span, credits, plural, alpha} from '../style.mjs';

const TABS = [['active', 'Активные'], ['open', 'Доступные'], ['done', 'Завершённые']];
const LIST_W = 560, ROW = 96;

export function createTasksApp(X) {
  const {m} = X;
  let tab = 'active', sel = null, list = [], listT = -9;

  function refresh(force = false) {
    if (!force && m.t - listT < 0.25 && m.t >= listT) return;
    listT = m.t; list = m.tasks();
  }
  const shown = () => list.filter((t) => (tab === 'done' ? t.group === 'done' || t.group === 'failed' : t.group === tab));
  const cur = () => list.find((t) => t.id === sel) ?? shown()[0] ?? null;

  /** Take a story on the band: the core gives it as a board would. */
  function take(t) {
    const r = X.act('story_take', {story: t.raw.id, wrist: true});
    if (!r?.ok) return;
    follow(t, true); tab = 'active'; sel = t.id; refresh(true);
    X.toast(`Взято: ${t.title}`, 'браслет ведёт к первому шагу');
  }
  function follow(t, quiet = false) {
    m.tracked = t.id; m.autoKey = null;
    if (t.src === 'story') m.R?.act?.('story_follow', {story: t.raw.id}, null, 0, {quiet: true});
    if (!quiet) X.sfx('press');
    X.dirty();
  }

  function row(ui, t, x, y, w, h) {
    const on = cur()?.id === t.id, tracked = m.trackedTask(list)?.id === t.id && t.group === 'active';
    const hv = ui.hot({id: `task:${t.id}`, x, y: y + 4, w: w - 8, h: h - 8, onPress: () => { sel = t.id; X.panel.resetScroll('steps'); X.sfx('select'); X.dirty(); }, hint: 'открыть'});
    ui.rect(x, y + 4, w - 8, h - 8, on ? C.cyanSoft : hv ? C.card2 : C.card, 12);
    if (on) ui.rect(x, y + 14, 5, h - 28, C.cyan, 2);
    const col = t.group === 'failed' ? C.red : t.group === 'done' ? C.green : t.src === 'story' ? C.amber : C.cyan;
    icon(ui.ctx, t.group === 'done' ? 'check' : t.group === 'failed' ? 'cross' : t.icon, x + 42, y + h / 2, 38, col, 1.8);
    ui.field(x, y, w - 8, h, () => {
      const pay = t.pay ? credits(t.pay) : '', pw = pay ? ui.measure(pay, T.xs, 600) + 20 : 0;
      ui.text(t.title, x + 78, y + 42, T.s, C.text, {weight: 600, max: w - 110});
      ui.text(tracked ? 'Отслеживается' : [t.src === 'story' && t.org ? null : t.kind, t.org ? m.org(t.org).short : null, t.minutes && t.group === 'open' ? `${t.minutes} мин` : null].filter(Boolean).join(' · '), x + 78, y + 78, T.xs, tracked ? C.cyan : C.dim, {weight: 500, max: w - 110 - pw});
      if (pay) ui.text(pay, x + w - 28, y + 78, T.xs, C.green, {align: 'right', weight: 600});
    });
  }

  function stepsHeight(ui, t, w) {
    let h = 0;
    for (const s of t.steps) h += Math.max(1, lines(ui, s.text, w - 60, T.s)) * T.s * 1.24 + 24;
    return h;
  }
  const lines = (ui, s, max, size) => {
    ui.font(size, 500);
    let n = 1, cur2 = '';
    for (const wd of String(s).split(/\s+/)) { const next = cur2 ? `${cur2} ${wd}` : wd; if (ui.ctx.measureText(next).width > max && cur2) { n++; cur2 = wd; } else cur2 = next; }
    return n;
  };

  function detail(ui, t, x, y, w, h) {
    X.card(ui, {x, y, w, h});
    const px = x + 32, pw = w - 64;
    ui.field(x, y, w, h, () => {
      icon(ui.ctx, t.icon, px + 16, y + 42, 34, t.src === 'story' ? C.amber : C.cyan, 1.9);
      ui.text([t.kind, t.org ? m.org(t.org).name : null].filter(Boolean).join(' · '), px + 44, y + 53, T.xs, C.dim, {weight: 600, max: pw - 44});
      let ly = y + 104;
      ly += ui.wrap(t.title, px, ly, pw, T.l, C.text, {weight: 650, lines: 2, lh: 1.14}) - 10;
      if (t.text) ly += ui.wrap(t.text, px, ly + 14, pw, T.s, C.soft, {weight: 450, lines: 4, lh: 1.26}) + 14;
      // Pay, standing, place, time: only what is known.
      const facts = [];
      if (t.pay) facts.push(['credit', 'Оплата', credits(t.pay), C.green]);
      const rep = typeof t.rep === 'number' ? (t.rep ? [[t.org, t.rep]] : []) : Object.entries(t.rep ?? {}).sort((a, b) => b[1] - a[1]);
      if (rep.length) facts.push(['law', 'Отношения', `${m.org(rep[0][0]).short} ${rep[0][1] > 0 ? '+' : '−'}${Math.abs(rep[0][1])}`, rep[0][1] > 0 ? C.green : C.red]);
      const d = t.target ? m.distTo(t.target) : null;
      if (t.target) facts.push(['pin', `${t.target.short ? 'Доска · ' : ''}${d !== null ? fmt(d) : 'Место'}`, t.target.short ?? t.target.name, C.text]);
      if (Number.isFinite(t.until) && t.until > m.t) facts.push(['clock', 'Осталось', span(t.until - m.t), C.amber]);
      if (t.minutes && t.group === 'open') facts.push(['clock', 'Займёт', `около ${t.minutes} мин`, C.text]);
      if (t.good) facts.push(['cargo', m.good(t.good).name, `${t.units} ${plural(t.units, 'единица', 'единицы', 'единиц')}`, C.text]);
      if (facts.length) {
        ly += 8;
        const n = Math.min(3, facts.length), fw = (pw - (n - 1) * 14) / n;
        facts.slice(0, 3).forEach(([ic, a, b, col], i) => {
          const fx = px + i * (fw + 14);
          ui.rect(fx, ly, fw, 92, C.card2, 12);
          icon(ui.ctx, ic, fx + 30, ly + 30, 28, C.dim, 1.9);
          ui.field(fx, ly, fw, 92, () => { ui.text(a, fx + 54, ly + 40, T.xs, C.dim, {weight: 500, max: fw - 66}); ui.text(b, fx + 18, ly + 77, T.s, col, {weight: 650, max: fw - 32}); });
        });
        ly += 108;
      }
      const by = y + h - 82, sh = by - ly - 14;
      if (t.steps.length && sh > 60) {
        const total = stepsHeight(ui, t, pw);
        ui.scroll('steps', px, ly, pw, sh, total, (sy) => {
          for (const s of t.steps) {
            const n = Math.max(1, lines(ui, s.text, pw - 60, T.s)), rh = n * T.s * 1.24 + 24, now = s === t.now && !s.done && t.group !== 'done';
            if (now) ui.rect(px, sy, pw - 12, rh - 4, C.cyanSoft, 10);
            if (s.done) icon(ui.ctx, 'check', px + 24, sy + 26, 30, C.green, 2.4); else if (now) icon(ui.ctx, 'right', px + 24, sy + 26, 30, C.cyan, 2.4); else ui.circle(px + 24, sy + 26, 8, C.faint, false, 2.5);
            ui.wrap(s.text, px + 52, sy + 37, pw - 60, T.s, s.done ? C.dim : now ? C.text : C.soft, {weight: now ? 600 : 500, lh: 1.24});
            sy += rh;
          }
        });
      }
      const act = t.group === 'active', tracked = m.trackedTask(list)?.id === t.id, story = t.src === 'story';
      const row = [];
      if (story && t.group === 'open') row.push({id: 'task:take', w: 1.1, text: 'Взять', icon: 'check', main: true, onPress: () => take(t)});
      if (act) row.push(tracked ? {id: 'task:map', w: 1.6, text: 'Показать на карте', main: true, onPress: () => X.go('map', {target: t.target}), off: !t.target} : {id: 'task:track', w: 1.4, text: 'Отслеживать', icon: 'target', main: true, onPress: () => follow(t)});
      if (t.target && !(act && tracked)) row.push({id: 'task:map', w: 1.6, text: story && t.group === 'open' ? 'Где доска' : 'Показать на карте', icon: story ? 'map' : null, main: !act && !story, onPress: () => X.go('map', {target: t.target})});
      if (t.target && (act || !story) && t.group !== 'done') row.push({id: 'task:lead', w: 1, text: m.target?.id === t.target.id ? 'Ведёт' : 'Вести', icon: 'route', disabled: m.target?.id === t.target.id, onPress: () => { if (act) follow(t); X.dev.map.setTarget({...t.target}); X.dirty(); }});
      const live = row.filter((b) => !b.off), sum = live.reduce((a, b) => a + b.w, 0), gap = 14, unit = Math.min(210, (pw - gap * (live.length - 1)) / Math.max(1, sum));
      let bx = px;
      for (const b of live) { X.button(ui, {...b, x: bx, y: by, w: b.w * unit, h: 56}); bx += b.w * unit + gap; }
      if (!live.length && t.group === 'open') ui.text('Берут у доски или у человека: здесь только условия.', px, by + 38, T.xs, C.dim, {weight: 500, max: pw});
    });
  }

  return {
    id: 'tasks', title: 'Задания', icon: 'tasks',
    badge: () => 0,
    open(o = {}) {
      refresh(true);
      if (o.id) { const t = list.find((x) => x.id === o.id); if (t) { sel = t.id; tab = t.group === 'failed' ? 'done' : t.group; } } else if (!shown().length) tab = list.some((t) => t.group === 'active') ? 'active' : 'open';
      X.dirty();
    },
    draw(ui, b) {
      refresh();
      const n = Object.fromEntries(TABS.map(([id]) => [id, list.filter((t) => (id === 'done' ? t.group === 'done' || t.group === 'failed' : t.group === id)).length]));
      const tw = b.w / 3;
      TABS.forEach(([id, name], i) => {
        const on = id === tab, x = b.x + i * tw;
        const hv = ui.hot({id: `tab:${id}`, x, y: b.y, w: tw - 10, h: 58, onPress: () => { tab = id; sel = null; X.panel.resetScroll('tasks'); X.sfx('select'); X.dirty(); }, hint: name});
        ui.rect(x, b.y, tw - 10, 58, on ? C.cyanSoft : hv ? C.card2 : C.card, 12);
        if (on) ui.rect(x + 18, b.y + 53, tw - 46, 4, C.cyan, 2);
        ui.text(`${name} · ${n[id]}`, x + (tw - 10) / 2, b.y + 39, T.s, on ? C.text : C.soft, {align: 'center', weight: on ? 650 : 550});
      });
      const y = b.y + 74, h = b.h - 74, rows = shown();
      if (!rows.length) {
        const s = {active: ['Активных дел нет', 'Выберите работу во вкладке «Доступные»: там видно, где её берут.'], open: ['Свободной работы нет', 'Узлы пока справляются сами. Загляните позже или спросите у людей.'], done: ['Здесь будет сделанное', 'Законченные истории и работы остаются в этом списке.']}[tab];
        X.card(ui, {x: b.x, y, w: b.w, h: 190});
        ui.text(s[0], b.x + 36, y + 78, T.l, C.text, {weight: 650}); ui.text(s[1], b.x + 36, y + 130, T.s, C.soft, {weight: 450, max: b.w - 72});
        return;
      }
      ui.list('tasks', b.x, y, LIST_W, h, rows, ROW, (t, rx, ry, rw, rh) => row(ui, t, rx, ry, rw, rh));
      const t = cur();
      if (t) detail(ui, t, b.x + LIST_W + 20, y, b.w - LIST_W - 20, h);
    },
    sig() { refresh(); const t = cur(); return `${tab}|${sel}|${list.map((x) => `${x.id}${x.group}${x.now?.text ?? ''}${x.steps.filter((s) => s.done).length}`).join()}|${Math.round((t?.target ? m.distTo(t.target) ?? 0 : 0) / 10)}|${t?.until ? Math.floor(m.t / 5) : ''}|${m.tracked}`; },
    alpha,
  };
}
