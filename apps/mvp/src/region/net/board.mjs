// The board of a node (`jobs` terminals): the stories that are handed out
// here, the work of this node (the other parts' jobs) and the freight that
// the network really needs. A list on the left, the chosen job on the right.
//
// Another part puts a job on the board by listing it in its state:
//   st.<part>.jobs = [{id, node, org, title, text, pay, rep?, minutes?,
//     status: 'open'|'taken'|'done'|'failed', steps?, act: {kind, …},
//     button?, drop?: {kind, …}}]
// `node` is a node's id or a subplace's; `boards`: several of them. `road`:
// where on the roads it is, {road, since, ways: {board: metres}, ride, good,
// units, to}; `st.<part>.busy`: the same, but somebody is at it already.
import {COL, icon, goodIcon, credits, groups, metres, span, cap1, DANGER, DANGER_COL} from './kit.mjs';

const PARTS = ['calls', 'labour', 'shift', 'squads', 'forge', 'law', 'prison', 'person'];
const LX = 24, TOP = 122, LW = 596, ROW = 112, DX = 636, DW = 620, PX = 664, PW = 564;
const KIND = {story: ['История', 'star', COL.amber], work: ['Работа', 'hand', COL.green], freight: ['Перевозка', 'truck', COL.cyan], salvage: ['Сбор груза', 'box', COL.orange]};
const STATE = {active: ['Идёт', COL.cyan], taken: ['Взято', COL.cyan], done: ['Сделано', COL.green], failed: ['Сорвано', COL.red], locked: ['Позже', COL.faint], garage: ['Едет ремонтник', COL.dim]};

export function boardPage(R, K) {
  const {g} = R;
  const sys = (t) => g.frames[t.place].toSys(t.pos);
  const say = (t, text) => { R.sfx('ui', {kind: 'ok', gain: 0.5}); R.screens.note(t, text, true, 5); };

  function items(t, node) {
    const out = [], st = R.st, here = new Set([node.id, t.place]);
    for (const s of st.story?.list ?? []) {
      if (!(s.boards ?? []).some((b) => here.has(b)) || s.status === 'locked') continue;
      const rep = Object.entries(s.reward?.rep ?? {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])[0];
      out.push({key: `s:${s.id}`, kind: 'story', rank: s.asks ? -1 : s.status === 'done' ? 9 : 0, title: s.title, org: s.org, text: s.text, pay: s.reward?.credits ?? 0, rep: rep ? [rep[0], rep[1]] : null, minutes: s.minutes, status: s.asks ? 'open' : s.status === 'active' ? 'active' : s.status === 'done' ? 'done' : 'open', steps: s.steps,
        take: () => { const r = R.act('story_take', {story: s.id}, sys(t), 2.8, {quiet: true}); if (r.ok) say(t, `Взято: ${s.title}. Браслет поведёт`); return r; }});
    }
    /** On the road: its name, how far from this very board, how long it waits, what it carries. */
    const onRoad = (r) => { const m = r?.ways?.[t.place] ?? r?.ways?.[node.id]; return r ? {road: r.road, way: m ?? null, ride: m ? m / (r.ride || 15) : null, brief: r.brief ?? null, waits: Math.max(0, st.t - r.since), good: r.good, units: r.units, to: r.to} : null; };
    for (const part of PARTS) for (const j of [...st[part]?.jobs ?? [], ...st[part]?.busy ?? []]) {
      if (!(j.boards ?? [j.board ?? j.node]).some((b) => here.has(b)) || j.status === 'done' || j.status === 'failed') continue;
      const send = (a, text) => () => { const {kind, ...o} = a; const r = R.act(kind, o, sys(t), 2.8, {quiet: true}); if (r.ok) say(t, r.text ?? text); return r; };
      out.push({key: `p:${part}:${j.id}`, kind: 'work', rank: j.button ? -1 : j.status === 'taken' || j.status === 'active' ? 1 : j.status === 'garage' ? 5 : 2, trip: onRoad(j.road), title: j.title, org: j.org, text: j.text, pay: j.pay, payNote: j.pay_note, rep: j.rep ? [j.org, j.rep] : null, minutes: j.minutes, until: j.until, status: j.status ?? 'open', steps: j.steps ?? [], button: j.button,
        ready: t.place === 'garage' && j.act && Number.isFinite(j.ready) ? {price: j.ready, take: send({...j.act, ready: true}, `Взято: вездеход собирают`)} : null,
        take: j.act ? send(j.act, `Взято: ${j.title}`) : null, drop: j.drop ? send(j.drop, 'Отказ принят') : null});
    }
    for (const j of st.net?.jobs ?? []) {
      if (j.status !== 'open' && j.status !== 'taken') continue;
      if (j.status === 'open' && j.kind === 'freight' && j.from !== node.id && j.to !== node.id) continue;
      const w = K.way(j.from, j.to), full = j.aboard >= j.units, G = K.good(j.good);
      const where = j.kind === 'salvage' ? 'у обломков' : j.from === node.id ? `в «${K.short(j.to)}»` : j.to === node.id ? `из «${K.short(j.from)}»` : `«${K.short(j.from)}» → «${K.short(j.to)}»`;
      out.push({key: `f:${j.id}`, kind: j.kind === 'salvage' ? 'salvage' : 'freight', care: R.tare?.care(j) ?? null, rank: j.status === 'taken' ? 1 : j.kind === 'salvage' ? 3 : 4, job: j, title: `${cap1(G.short)} × ${j.units} ${where}`, org: j.org, text: j.text, pay: j.pay, rep: [j.org, j.rep], minutes: j.minutes, status: j.status, steps: j.steps, urgent: j.urgent, danger: j.danger, len: w?.len, good: j.good, units: j.units, kg: j.kg, until: j.until,
        take: () => { const r = R.act('net_job_take', {job: j.id}, sys(t), 2.8, {quiet: true}); if (r.ok) say(t, j.kind === 'salvage' ? 'Взято. Место на карте браслета' : j.from === node.id ? 'Взято. Встаньте в док: погрузчик нагрузит сам' : `Взято. Груз ждёт: «${K.short(j.from)}»`); return r; },
        out: j.status === 'taken' && j.from === node.id && j.kind === 'freight' && !full ? () => { const r = R.act('net_job_out', {job: j.id}, sys(t), 2.8, {quiet: true}); if (r.ok) say(t, `${K.dockName(r.dock)}: погрузчик выносит ящики во двор`); return r; } : null,
        drop: () => { const r = R.act('net_job_drop', {job: j.id}, sys(t), 2.8, {quiet: true}); if (r.ok) R.screens.note(t, 'Отказ записан, доверия стало меньше'); return r; }});
    }
    return out.sort((a, b) => a.rank - b.rank || (a.kind === 'freight' && b.kind === 'freight' ? (a.job.to === node.id) - (b.job.to === node.id) || b.urgent - a.urgent || b.pay - a.pay : 0));
  }

  /** Freight with character (region/tare.mjs) goes under its own word and colour. */
  const kindOf = (it) => (it.care ? [it.care.name, it.care.icon, it.care.col] : KIND[it.kind]);
  function row(ui, t, it, x, y, w, h) {
    const [word, ic, col] = kindOf(it), on = t.st.sel === it.key, over = it.status !== 'open';
    const hot = ui.hot({id: `job:${it.key}`, x, y: y + 4, w: w - 6, h: h - 8, onPress: () => { t.st.sel = it.key; t.panel.resetScroll('steps'); }, hint: it.title});
    ui.rect(x, y + 4, w - 6, h - 8, on ? COL.panel2 : hot ? COL.hot : COL.panel, 10);
    ui.rect(x, y + 14, 7, h - 28, on ? COL.orange : col, 3);
    icon(ui.ctx, it.good && it.kind !== 'story' ? goodIcon(it.good) : ic, x + 48, y + h / 2, 48, it.good ? K.good(it.good).color : col, 1.9);
    const [state, sc] = STATE[it.status] ?? ['', COL.dim];
    ui.text(it.title, x + 90, y + 48, 37, it.status === 'done' ? COL.dim : COL.text, {weight: 650, min: 30, max: w - 120});
    const pay = it.pay ? credits(it.pay) : it.payNote ?? '', pw = pay ? ui.measure(pay, 36, 700) + 26 : 0;
    if (pay) ui.text(pay, x + w - 26, y + 90, 36, COL.green, {align: 'right', weight: 700});
    const T = it.trip, info = (T ? [T.way ? metres(T.way) : T.road, over ? null : `ждёт ${span(T.waits)}`] : [over ? null : word, it.minutes ? `${it.minutes} мин` : null, it.urgent ? 'срочно' : null]).filter(Boolean).join(' · ');
    let cx = x + 90;
    if (over) cx += ui.text(state, cx, y + 88, 31, sc, {weight: 700}) + 14;
    ui.text(info, cx, y + 88, 31, it.urgent && !over ? COL.amber : COL.dim, {weight: 500, min: 26, max: x + w - pw - cx - 16});
  }

  function detail(ui, t, it) {
    const [word, ic, col] = kindOf(it), H = ui.h - TOP - 24;
    ui.rect(DX, TOP, DW, H, COL.panel, 12);
    icon(ui.ctx, ic, PX + 18, TOP + 42, 38, col, 2);
    ui.text([word, it.org ? K.org(it.org).name : null].filter(Boolean).join(' · '), PX + 48, TOP + 54, 32, COL.dim, {weight: 600, min: 26, max: PW - 50});
    let y = TOP + 112;
    y += ui.wrap(it.title, PX, y, PW, 46, COL.text, {weight: 700, lines: 2, lh: 1.14}) + 2;
    const taken = it.status === 'taken' || it.status === 'active', by = TOP + H - 100;
    // The rule of a freight with character, and how it is now.
    if (it.care) {
      const c = it.care, tone = c.now ? (c.bad ? COL.red : COL.green) : c.col, w = c.now ? ui.measure(c.now, 34, 700) + 20 : 0;
      ui.rect(PX - 12, y - 30, PW + 24, 62, '#0a171e', 10); ui.rect(PX - 12, y - 30, 6, 62, c.col, 3);
      icon(ui.ctx, c.icon, PX + 22, y + 1, 36, c.col, 2.1);
      ui.text(cap1(c.line), PX + 50, y + 12, 34, COL.text, {weight: 600, min: 26, max: PW - 52 - w});
      if (c.now) ui.text(c.now, PX + PW, y + 12, 34, tone, {align: 'right', weight: 700});
      y += 74;
    }
    if (!taken && it.trip) y += ui.wrap(cap1(it.trip.road), PX, y, PW, 34, COL.cyan, {weight: 600, lines: 1, lh: 1.26});
    const words = it.trip?.brief ?? it.text;
    if (!taken && words) y += ui.wrap(words, PX, y, PW, 34, COL.text, {weight: 450, lines: it.trip ? 4 : 5, lh: 1.26}) + 6;
    if (!taken) {
      // Pay and conditions: what is known, two in a row.
      const f = [];
      if (it.pay || it.payNote) f.push(['Оплата', it.pay ? credits(it.pay) : it.payNote, COL.green, it.trip && it.rep ? `доверие +${it.rep[1]}` : null]);
      if (it.rep && !it.trip) f.push(['Отношения', `${it.rep[1] > 0 ? '+' : '−'}${Math.abs(it.rep[1])}`, it.rep[1] > 0 ? COL.green : COL.red, K.org(it.rep[0]).short]);
      if (it.trip) {
        const T = it.trip, G = T.units ? K.good(T.good) : null;
        f.push(['Везёт', G ? `${T.units} × ${G.short.toLowerCase()}` : 'порожняком', G ? COL.text : COL.dim, G ? `в «${K.short(T.to)}»` : null]);
        f.push(['Ждёт', span(T.waits), T.waits > 420 ? COL.amber : COL.text]);
        if (T.way) f.push(['Ехать', metres(T.way), COL.text, `≈ ${span(Math.max(60, Math.round(T.ride / 60) * 60))}`]);
      }
      if (it.units) f.push(['Груз', `${it.units} × ${groups(it.kg / it.units)} кг`, COL.text]);
      if (it.len) f.push([cap1(DANGER[it.danger] ?? 'дорога'), metres(it.len), DANGER_COL[it.danger] ?? COL.text]);
      if (it.minutes && f.length % 2) f.push(['Займёт', `${it.minutes} мин`, COL.text]);
      const fw = (PW - 14) / 2, y0 = Math.min(y - 14, by - 12 - Math.ceil(f.length / 2) * 104);
      f.forEach(([a, b, c, who], i) => {
        const x = PX + (i % 2) * (fw + 14), fy = y0 + Math.floor(i / 2) * 104;
        ui.rect(x, fy, fw, 92, '#0a171e', 10);
        const aw = ui.text(a, x + 20, fy + 36, 28, COL.dim, {weight: 500, min: 26, max: fw - 34});
        // On the road the short word stands over the number: there is room for all of it.
        if (who && it.trip) ui.text(who, x + fw - 16, fy + 36, 27, COL.text, {align: 'right', weight: 600, min: 24, max: fw - 48 - aw});
        const w = ui.text(b, x + 20, fy + 78, 38, c, {weight: 700, min: 30, max: fw - 34});
        if (who && !it.trip) ui.text(who, x + 32 + w, fy + 78, 30, COL.text, {weight: 600, min: 26, max: fw - 46 - w});
      });
    } else {
      // The steps, the present one marked; the list keeps it in view.
      const left = it.until ? it.until - R.st.t : null;
      if (left !== null) { ui.text(`Осталось ${span(left)}`, PX, y, 34, left < 300 ? COL.red : COL.amber, {weight: 600}); y += 26; }
      const steps = it.steps ?? [], now = Math.max(0, steps.findIndex((s) => s.now)), room = by - y - 12;
      let first = 0, used = 0;
      const hs = steps.map((s) => K.lines(ui, s.text, PW - 52, 34) * 41 + 18);
      for (let i = now; i >= 0; i--) { used += hs[i]; if (used > room * 0.62) { first = i; break; } first = i; }
      let sy = y;
      for (let i = first; i < steps.length && sy + hs[i] <= by - 8; i++) {
        const s = steps[i], c = s.done ? COL.dim : s.now ? COL.text : COL.faint;
        if (s.now) ui.rect(PX - 12, sy, PW + 24, hs[i] - 4, COL.panel2, 8);
        if (s.done) icon(ui.ctx, 'check', PX + 16, sy + 26, 32, COL.green, 2.6); else if (s.now) icon(ui.ctx, 'right', PX + 16, sy + 26, 32, COL.cyan, 2.6); else ui.circle(PX + 16, sy + 26, 8, COL.faint, false, 3);
        ui.wrap(s.text, PX + 46, sy + 38, PW - 52, 34, c, {weight: s.now ? 600 : 500, lh: 1.2});
        sy += hs[i];
      }
    }
    // What can be done with it now.
    const b = [];
    if (it.status === 'open' && it.take) b.push({id: 'take', text: it.button ?? 'Взять', accent: true, w: 1.5, onPress: it.take, hint: `${it.button ?? 'Взять'}: ${it.title}`});
    if (it.status === 'open' && it.ready) b.push({id: 'ready', text: `С машиной: ${credits(it.ready.price)}`, size: 34, accent: true, w: 2.3, onPress: it.ready.take, hint: 'Взять: вездеход и кейс с нужными запасными соберёт механик'});
    if (it.out) b.push({id: 'out', text: 'Выдать во двор', accent: true, w: 1.5, onPress: it.out, hint: 'Выдать ящики во двор'});
    if (taken && it.drop) b.push({id: 'drop', text: 'Отказаться', w: 1, onPress: it.drop, hint: 'Отказаться от работы'});
    const sum = b.reduce((a, x) => a + x.w, 0), gap = 14, unit = (PW - gap * (b.length - 1)) / Math.max(sum, 1.5);
    let bx = PX;
    for (const x of b) { ui.button({...x, x: bx, y: by, w: x.w * unit, h: 80, size: x.size ?? 40, align: 'center'}); bx += x.w * unit + gap; }
    if (!b.length) ui.text(it.status === 'done' ? 'Сделано' : it.status === 'garage' ? 'Ремонтник гаража уже едет туда' : it.kind === 'story' ? 'Идёт: дорогу показывает браслет' : 'Условия у бригадира', PX, by + 52, 34, it.status === 'done' ? COL.green : COL.cyan, {weight: 600, min: 27, max: PW});
  }

  return {
    title: (t) => { const n = K.nodeAt(t.place); return n ? `Наряды: ${R.data.subplaces?.find((s) => s.id === t.place)?.short ?? n.short}` : t.name; },
    build(ui, t) {
      const node = K.nodeAt(t.place);
      if (!node) return;
      const list = items(t, node);
      if (!list.length) {
        ui.text('Свободной работы нет', 34, 220, 48, COL.text, {weight: 700});
        ui.wrap('Узлы пока справляются сами. Новые наряды появляются каждые несколько минут: сеть считает, чего не хватает.', 34, 290, ui.w - 80, 36, COL.dim);
        return;
      }
      // What waits for exactly this board (the story's job, one's pay) is first and opens by itself.
      const first = list[0], urge = first.rank < 0 ? first.key : null;
      if (urge && urge !== t.st.urge) t.st.sel = urge;
      t.st.urge = urge;
      if (!list.some((x) => x.key === t.st.sel)) t.st.sel = first.key;
      ui.list('jobs', LX, TOP, LW, ui.h - TOP - 24, list, ROW, (it, x, y, w, h) => row(ui, t, it, x, y, w, h));
      detail(ui, t, list.find((x) => x.key === t.st.sel));
    },
  };
}
