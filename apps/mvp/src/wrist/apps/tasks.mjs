// «Задания»: the stories, the freight of the network, the norms at the
// machines, the workshop's orders and the far runs in one list by state; on
// the right the chosen one with its steps, pay and the way to its place. What
// a board gives the band can take too (`wrist: true`), and it leads there.
import {C, T, icon, goodIcon, dist as fmt, span, credits, plural, alpha, cap1, kg} from '../style.mjs';

const TABS = [['active', 'Активные'], ['open', 'Доступные'], ['done', 'Завершённые']];
const LIST_W = 600, ROW = 96, HEADER = 50;
const DANGER_WORD = ['тихая', 'обычная', 'опасная', 'очень опасная'], DANGER_TONE = [C.green, C.soft, C.amber, C.red];
const PART = ['story', 'haul', 'craft', 'shop', 'now', 'far'];

export function createTasksApp(X) {
  const {m} = X;
  let tab = 'active', sel = null, list = [], listT = -9, sure = null; // the task whose giving up was asked once, till when

  function refresh(force = false) {
    if (!force && m.t - listT < 0.25 && m.t >= listT) return;
    listT = m.t;
    const d = new Map(), far = (t) => { if (!d.has(t.id)) d.set(t.id, t.target ? m.distTo(t.target) ?? 1e12 : 1e12); return d.get(t.id); };
    list = m.tasks().slice();
    // Nearer work first within its part; the stories keep their order.
    list.sort((a, b) => PART.indexOf(a.part) - PART.indexOf(b.part) || (a.part === 'story' ? 0 : Math.round(far(a) / 50) - Math.round(far(b) / 50)));
    for (const t of list) t.far = far(t);
  }
  const inTab = (t) => (tab === 'done' ? t.group === 'done' || t.group === 'failed' : t.group === tab);
  const shown = () => list.filter(inTab);
  const cur = () => shown().find((t) => t.id === sel) ?? shown()[0] ?? null;

  /** Take a task on the band: the core gives it as a board would. */
  function take(t) {
    const {kind, ...a} = t.take, r = X.act(kind, {...a, wrist: true});
    if (!r?.ok) return;
    follow(t, true); tab = 'active'; sel = t.id; refresh(true); X.panel.resetScroll('tasks');
    X.toast(`Взято: ${t.title}`, t.target || t.src === 'story' ? 'браслет ведёт к первому шагу' : '');
  }
  /** Give a task back: asked twice, for the customer remembers it. */
  function drop(t) {
    if (sure?.id !== t.id || m.t > sure.t) { sure = {id: t.id, t: m.t + 4}; X.sfx('select'); X.dirty(); return; }
    sure = null;
    const {kind, ...a} = t.drop, r = X.act(kind, a);
    if (r?.ok) { if (m.tracked === t.id) m.tracked = null; refresh(true); X.toast(`Отказались: ${t.title}`, ''); }
  }
  function claim(t) {
    const {kind, ...a} = t.claim, was = m.wallet, r = X.act(kind, {...a, wrist: true});
    if (r?.ok) { refresh(true); X.toast(`Расчёт получен: ${credits(m.wallet - was)}`, t.title); }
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
      ui.text(t.title, x + 72, y + 42, T.s, C.text, {weight: 600, max: w - 98});
      const d = t.group !== 'done' && t.far < 1e9 ? fmt(t.far) : null;
      const line = t.claim ? 'Ждёт расчёт' : tracked ? 'Отслеживается' : [t.sub ?? (t.org ? m.org(t.org).short : t.kind), t.minutes && t.group === 'open' ? `${t.minutes} мин` : d].filter(Boolean).join(' · ');
      ui.text(line, x + 72, y + 78, T.xs, t.claim ? C.green : tracked ? C.cyan : t.urgent && t.group === 'open' ? C.amber : C.dim, {weight: 500, max: w - 104 - pw});
      if (pay) ui.text(pay, x + w - 28, y + 78, T.xs, C.green, {align: 'right', weight: 600});
    });
  }
  /** The list with the name of each part over its tasks. */
  function column(ui, x, y, w, h) {
    const rows = shown(), parts = PART.map((p) => [p, rows.filter((t) => t.part === p)]).filter(([, l]) => l.length), heads = parts.length > 1;
    const total = rows.length * ROW + (heads ? parts.length * HEADER : 0);
    ui.scroll('tasks', x, y, w, h, total, (sy) => {
      for (const [p, l] of parts) {
        if (heads) { ui.text(m.taskGroups[p], x + 6, sy + 35, T.xs, C.dim, {weight: 600}); sy += HEADER; }
        for (const t of l) { if (sy + ROW > y - 4 && sy < y + h + 4) row(ui, t, x, sy, w - 12, ROW); sy += ROW; }
      }
    }, ROW);
  }

  const lines = (ui, s, max, size) => {
    ui.font(size, 500);
    let n = 1, cur2 = '';
    for (const wd of String(s).split(/\s+/)) { const next = cur2 ? `${cur2} ${wd}` : wd; if (ui.ctx.measureText(next).width > max && cur2) { n++; cur2 = wd; } else cur2 = next; }
    return n;
  };
  function stepsHeight(ui, t, w) {
    let h = 0;
    for (const s of t.steps) h += Math.max(1, lines(ui, s.text, w - 74, T.s)) * T.s * 1.24 + 24;
    return h;
  }
  /** Pay, standing, place, load, road, time: only what is known. */
  function factsOf(t) {
    const out = [];
    if (t.pay) out.push(['credit', 'Оплата', credits(t.pay), C.green]);
    if (t.care) out.push([t.care.icon, t.care.now ? t.care.name : 'Условие', t.care.now ?? t.care.line, t.care.now ? (t.care.bad ? C.red : C.green) : C.text]);
    const d = X.wayTo(t.target);
    if (t.target) out.push([t.target.short ? 'jobs' : 'pin', d !== null ? fmt(d) : 'Место', t.target.short ?? m.shortOf(t.target), C.text]);
    if (t.good) out.push([goodIcon(t.good), t.group === 'active' ? `Погружено ${Math.min(t.load, t.units)} из ${t.units}` : `${t.units} ${plural(t.units, 'ящик', 'ящика', 'ящиков')}${Number.isFinite(t.raw?.kg) ? ` · ${kg(t.raw.kg * 1000)}` : ''}`, cap1(m.good(t.good).short), C.text]);
    if (t.k !== undefined && t.group === 'active') out.push(['check', 'Норма', `${Math.round(t.k * 100)} %`, C.text]);
    const rep = typeof t.rep === 'number' ? (t.rep ? [[t.org, t.rep]] : []) : Object.entries(t.rep ?? {}).sort((a, b) => b[1] - a[1]);
    if (rep.length) out.push(['law', m.org(rep[0][0]).short, `${rep[0][1] > 0 ? '+' : '−'}${Math.abs(rep[0][1])} доверия`, rep[0][1] > 0 ? C.green : C.red]);
    if (Number.isFinite(t.until) && t.until > m.t && t.group === 'active') out.push(['clock', 'Осталось', span(t.until - m.t), C.amber]);
    if (t.danger !== undefined && t.danger !== null) out.push(['danger', 'Дорога', DANGER_WORD[t.danger] ?? '', DANGER_TONE[t.danger] ?? C.text]);
    if (t.minutes && t.group === 'open') out.push(['clock', 'Займёт', `около ${t.minutes} мин`, C.text]);
    return out;
  }

  function detail(ui, t, x, y, w, h) {
    X.card(ui, {x, y, w, h});
    const px = x + 32, pw = w - 64;
    ui.field(x, y, w, h, () => {
      icon(ui.ctx, t.icon, px + 16, y + 42, 34, t.src === 'story' ? C.amber : C.cyan, 1.9);
      ui.text([t.kind, t.org ? m.org(t.org).name : null].filter(Boolean).join(' · '), px + 44, y + 53, T.xs, C.dim, {weight: 600, max: pw - 44});
      let ly = y + 104;
      ly += ui.wrap(t.title, px, ly, pw, T.l, C.text, {weight: 650, lines: 2, lh: 1.14}) - 10;
      const say = t.group === 'done' && t.end ? t.end : t.text;
      if (say) ly += ui.wrap(say, px, ly + 14, pw, T.s, C.soft, {weight: 450, lines: 4, lh: 1.26}) + 14;
      const facts = t.group === 'done' ? [] : factsOf(t), by = y + h - 82;
      if (facts.length) {
        ly += 8;
        const room = by - ly - (t.steps.length ? Math.min(210, stepsHeight(ui, t, pw)) : 0), most = Math.max(1, Math.min(2, Math.floor(room / 104)));
        // Rows of tiles, each as wide as its words; what is left over is shared out.
        const rows = [];
        for (const f of facts) {
          const need = Math.min(pw, Math.ceil(Math.max(ui.measure(f[1], T.xs, 500) + 74, ui.measure(f[2], T.s, 650) + 38))), r = rows[rows.length - 1];
          if (r && r.list.length < 3 && r.w + 14 + need <= pw) { r.list.push([f, need]); r.w += 14 + need; } else if (rows.length < most) rows.push({list: [[f, need]], w: need}); else break;
        }
        rows.forEach((r, j) => {
          const more = Math.min(150, (pw - r.w) / r.list.length), fy = ly + j * 104;
          let fx = px;
          for (const [[ic, a, b, col], need] of r.list) {
            const fw = need + more;
            ui.rect(fx, fy, fw, 92, C.card2, 12);
            icon(ui.ctx, ic, fx + 32, fy + 30, 28, C.dim, 1.9);
            ui.field(fx, fy, fw, 92, () => { ui.text(a, fx + 56, fy + 40, T.xs, C.dim, {weight: 500, max: fw - 62}); ui.text(b, fx + 18, fy + 77, T.s, col, {weight: 650, max: fw - 26}); });
            fx += fw + 14;
          }
        });
        ly += rows.length * 104 + 4;
      }
      const sh = by - ly - 14;
      if (t.steps.length && sh > 60) {
        const total = stepsHeight(ui, t, pw);
        ui.scroll('steps', px, ly, pw, sh, total, (sy) => {
          for (const s of t.steps) {
            const n = Math.max(1, lines(ui, s.text, pw - 74, T.s)), rh = n * T.s * 1.24 + 24, now = s === t.now && !s.done && t.group !== 'done', done = s.done || t.group === 'done';
            if (now) ui.rect(px, sy, pw - 12, rh - 4, C.cyanSoft, 10);
            if (done) icon(ui.ctx, 'check', px + 24, sy + 26, 30, C.green, 2.4); else if (now) icon(ui.ctx, 'right', px + 24, sy + 26, 30, C.cyan, 2.4); else ui.circle(px + 24, sy + 26, 8, C.faint, false, 2.5);
            ui.wrap(s.text, px + 52, sy + 37, pw - 74, T.s, done ? C.dim : now ? C.text : C.soft, {weight: now ? 600 : 500, lh: 1.24});
            sy += rh;
          }
        });
      }
      const act = t.group === 'active', tracked = m.trackedTask(list)?.id === t.id, open = t.group === 'open', can = (open || (act && t.raw?.asks)) && t.take; // a story one woke up in still waits to be taken as a job
      const row2 = [];
      if (t.claim) row2.push({id: 'task:claim', text: 'Получить расчёт', icon: 'credit', main: true, onPress: () => claim(t)});
      if (can) row2.push({id: 'task:take', text: act ? 'Взять наряд' : 'Взять', icon: 'check', main: true, onPress: () => take(t)});
      if (act && !tracked && !t.claim) row2.push({id: 'task:track', text: 'Отслеживать', icon: 'target', main: !can, onPress: () => follow(t)}); // it leads there too
      if (t.target && t.group !== 'done') {
        row2.push({id: 'task:map', text: t.src === 'story' && open ? 'Где доска' : 'На карте', icon: 'map', main: !can && !t.claim && (tracked || !act), onPress: () => X.go('map', {target: t.target})});
        if (!can && !(act && !tracked && !t.claim)) row2.push({id: 'task:lead', text: m.target?.id === t.target.id ? 'Ведёт' : 'Вести', icon: 'route', disabled: m.target?.id === t.target.id, onPress: () => { if (act) follow(t); X.dev.map.setTarget({...t.target}); X.dirty(); }});
      }
      if (act && t.drop) { const ask = sure?.id === t.id && m.t < sure.t; row2.push({id: 'task:drop', text: ask ? 'Точно?' : 'Отказаться', danger: true, onPress: () => drop(t)}); }
      // Each as wide as its words, and a little more where there is room.
      const gap = 12, need = row2.map((b) => Math.max(150, ui.measure(b.text, T.xs, 650) + (b.icon ? 86 : 50))), k = Math.min(1.3, (pw - gap * (row2.length - 1)) / Math.max(1, need.reduce((a, b) => a + b, 0)));
      let bx = px;
      row2.forEach((b, i) => { X.button(ui, {...b, x: bx, y: by, w: need[i] * k, h: 56}); bx += need[i] * k + gap; });
      if (!row2.length && open) ui.text('Берут у доски или у человека: здесь только условия.', px, by + 38, T.xs, C.dim, {weight: 500, max: pw});
    });
  }

  return {
    id: 'tasks', title: 'Задания', icon: 'tasks', take,
    /** Money that waits to be taken. */
    badge: () => m.tasks().filter((t) => t.claim).length,
    open(o = {}) {
      refresh(true);
      if (o.id) { const t = list.find((x) => x.id === o.id); if (t) { sel = t.id; tab = t.group === 'failed' ? 'done' : t.group; } } else {
        if (!shown().length) tab = list.some((t) => t.group === 'active') ? 'active' : 'open';
        if (!shown().some((t) => t.id === sel)) sel = m.trackedTask(list)?.id ?? null; // the one the band leads by
      }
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
      const y = b.y + 74, h = b.h - 74;
      if (!shown().length) {
        const s = {active: ['Активных дел нет', 'Выберите работу во вкладке «Доступные»: её можно взять прямо с браслета.'], open: ['Свободной работы нет', 'Узлы пока справляются сами. Загляните позже или спросите у людей.'], done: ['Здесь будет сделанное', 'Законченные истории и работы остаются в этом списке.']}[tab];
        X.card(ui, {x: b.x, y, w: b.w, h: 190});
        ui.text(s[0], b.x + 36, y + 78, T.l, C.text, {weight: 650}); ui.text(s[1], b.x + 36, y + 130, T.s, C.soft, {weight: 450, max: b.w - 72});
        return;
      }
      column(ui, b.x, y, LIST_W, h);
      const t = cur();
      if (t) detail(ui, t, b.x + LIST_W + 20, y, b.w - LIST_W - 20, h);
    },
    sig() { refresh(); const t = cur(); return `${tab}|${sel}|${list.map((x) => `${x.id}${x.group}${x.now?.text ?? ''}${x.steps.filter((s) => s.done).length}`).join()}|${Math.round((t?.target ? m.distTo(t.target) ?? 0 : 0) / 10)}|${t?.until ? Math.floor(m.t / 5) : ''}|${m.tracked}|${sure && m.t < sure.t ? 1 : 0}|${m.target?.id ?? ''}`; },
    alpha,
    leadTo() { const t = cur(); if (!t?.target || t.group === 'done' || t.group === 'failed') return null; return t.group === 'active' ? {...t.target, task: t.id} : t.target; },
    get tab() { return tab; }, get list() { refresh(); return list; },
  };
}
