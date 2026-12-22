// The big bench's own screen (terminal `works_forge`): what to put together,
// out of which units and what the numbers become; what the person has made and
// fitted; the paid orders. It shows and sends, the core counts
// (region/forge.rs): the preview uses the same formula and the same data.
import {kg} from './bench.mjs';

const SHOP = 500;
const num = (v, d = 0) => (+v).toFixed(d).replace('.', ',');
const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };

/** The numbers of a weapon's parts: `parts` {slot: {id, q}}, as `numbers` in region/forge.rs. */
export function numbersOf(data, kind, parts) {
  const w = data.weapons[kind], n = {...w.base}, mul = [];
  for (const s of w.slots) {
    const p = parts?.[s.slot], id = p?.id ?? (parts ? null : w.factory[s.slot]), def = data.parts[id];
    if (!def) continue;
    Object.assign(n, def.set ?? {});
    for (const [k, v] of Object.entries(def.add ?? {})) n[k] = (n[k] ?? 0) + v;
    for (const [k, v] of Object.entries(def.mul ?? {})) mul.push([k, v]);
    const q = ((p?.q ?? SHOP) - SHOP) / SHOP;
    for (const [k, a] of Object.entries(def.quality ?? {})) mul.push([k, 1 + a * q]);
  }
  for (const [k, v] of mul) n[k] = (n[k] ?? 0) * v;
  return n;
}
/** What a screen says of a weapon: [short name, value, digits, unit, is less better]. */
const SAY = [
  ['дальность', (n) => n.range, 0, ' м', 0], ['разброс', (n) => n.spread * 5.52, 1, ' см', 1], ['выстрел', (n) => n.every, 2, ' с', 1], ['урон', (n) => Math.max(n.damage, n.charge_dmg), 0, '', 0],
  ['в ячейке', (n) => Math.floor(Math.floor(n.battery) / Math.max(1, n.cost)), 0, '', 0], ['слышно за', (n) => n.heard, 0, ' м', 1], ['вскинуть', (n) => n.draw, 2, ' с', 1],
];
export function moduleFactor(data, id, what, q) { const m = data.modules[id], e = m.effect[what]; return (1 + e) * (1 + m.a * (q - SHOP) / SHOP * Math.sign(e)); }
const STAT = (k) => (k === 'damage' ? 'damage_in' : k);
export const TARGET = {suit: 'скафандр', car: 'машина', ship: 'корабль'};

export function createForgeScreen(R, bench) {
  const data = R.data.forge, COLS = {good: '#5fe08a', bad: '#ffb53d'};
  const st = () => R.st.forge ?? {};
  const order = () => st().bench?.order ?? null;
  const sysOf = (t) => R.frameOf(t.place).toSys(t.pos);
  const act = (t, kind, extra, ok) => {
    const r = R.act(kind, extra, sysOf(t), 2.7, {quiet: true});
    if (r.ok) { R.sfx('ui', {kind: 'ok', gain: 0.5}); if (ok) R.screens.note(t, ok, true); }
    return r;
  };
  const carried = () => { const p = R.st.person ?? {}; return [p.hand, p.hands, ...(p.back?.items ?? []), ...(p.belt ?? [])].filter(Boolean); };
  const pieces = (good) => carried().filter((t) => (t.kind === 'ingot' || t.kind === 'chunk') && t.good === good).sort((a, b) => (b.module?.by === 'player') - (a.module?.by === 'player') || (b.quality ?? 0) - (a.quality ?? 0));
  const idsOf = (s) => (data.weapons[s.recipe] ? data.weapons[s.recipe].slots.map((x) => s.opts[x.slot]).filter(Boolean) : data.modules[s.recipe].parts);
  /** What material a set of parts eats: {good: grams}. */
  function needOf(ids) { const n = {}; for (const id of ids) { const m = data.parts[id].make; if (m) n[m.good] = (n[m.good] ?? 0) + m.g; } return n; }
  const buyOf = (ids) => ids.reduce((a, id) => a + (st().bench?.prices?.[id] ?? data.parts[id].ready?.price ?? 0), 0);
  /** The quality the carried material would give a made part. */
  function qOf(id) { const m = data.parts[id].make; if (!m) return SHOP; const list = pieces(m.good); return list[0]?.quality ?? SHOP; }

  R.screen('forge', {
    reach: 2.6,
    title: (t) => { const o = order(), s = t.st; return s.tab && s.tab !== 'make' ? 'Большой верстак' : o ? o.name : s.recipe ? (data.weapons[s.recipe] ?? data.modules[s.recipe]).name : 'Большой верстак'; },
    build(ui, t) {
      const s = t.st, C = ui.COL;
      s.tab ??= 'make';
      const jobs = st().jobs ?? [], mine = (st().items ?? []).length + (st().fitted ?? []).length;
      ui.tabs(28, 114, ui.w - 50, 62, [{id: 'make', label: 'Собрать'}, {id: 'items', label: mine ? `Моё: ${mine}` : 'Моё'}, {id: 'jobs', label: `Заказы: ${jobs.filter((j) => j.status === 'open' || j.status === 'taken').length}`}], s.tab, (id) => { s.tab = id; }, 40);
      if (s.tab === 'items') return items(ui, t, C);
      if (s.tab === 'jobs') return orders(ui, t, C, jobs);
      if (order()) return progress(ui, t, C, order());
      if (s.recipe) return data.weapons[s.recipe] ? weapon(ui, t, C) : modul(ui, t, C);
      return list(ui, t, C);
    },
  });

  // ---- what the bench can make
  function open(t, id) {
    const s = t.st;
    s.recipe = id; s.opts = data.weapons[id] ? {...data.weapons[id].start} : {};
  }
  function list(ui, t, C) {
    const W = 604, tile = (id, x, y, name, sub, right) => ui.button({id: `r:${id}`, x, y, w: W, h: 98, text: name, sub, right, size: 44, hint: `открыть: ${name}`, onPress: () => open(t, id)});
    Object.entries(data.weapons).forEach(([id, w], i) => tile(id, 28 + i * (W + 16), 190, w.name, id === 'carbine' ? 'пять узлов, насадка' : 'тихий, на бедре', ''));
    ui.text('Модули', 34, 338, 40, C.dim, {weight: 700}); ui.rect(200, 324, ui.w - 228, 3, C.line);
    Object.entries(data.modules).forEach(([id, m], i) => {
      const k = Object.keys(m.effect)[0], v = Math.round((moduleFactor(data, id, k, SHOP) - 1) * 100);
      tile(id, 28 + (i % 2) * (W + 16), 356 + Math.floor(i / 2) * 106, m.name, `${TARGET[m.target]} · ${m.short}`, `${v > 0 ? '+' : '−'}${Math.abs(v)} %`);
    });
  }

  function needLine(ui, t, C, ids, y) {
    let x = 34;
    x += ui.text('Материал: ', x, y, 38, C.dim);
    const list = Object.entries(needOf(ids));
    if (!list.length) { ui.text('не нужен', x, y, 38, C.text); return; }
    list.forEach(([good, g], i) => {
      const d = data.stock[good], n = Math.ceil(g / d.g), have = pieces(good), own = have.filter((h) => h.module?.by === 'player').length;
      const nm = {alloy: 'сплав', metal: 'сталь', crystal: 'кристалл'}[good];
      x += ui.text(`${i ? ', ' : ''}${nm} ${n} шт.`, x, y, 38, C.text);
      x += ui.text(have.length ? ` · у вас ${have.length}${own ? ', свои' : ''}` : t.st.job ? ' · даёт цех' : ` · на полке ${st().bench?.stock?.[good]?.price ?? '—'} кр`, x, y, 38, have.length >= n ? C.green : C.amber);
    });
  }
  function bottom(ui, t, C, ids) {
    const s = t.st, buy = s.job ? 0 : buyOf(ids), poor = R.wallet() < buy;
    ui.button({id: 'back', x: 28, y: 712, w: 210, h: 76, text: 'Назад', size: 42, align: 'center', onPress: () => { s.recipe = null; }});
    ui.button({id: 'go', x: 254, y: 712, w: ui.w - 282, h: 76, text: 'Собрать', right: s.job ? 'по наряду' : buy ? `готовые узлы ${buy} кр` : 'без доплаты', rightColor: poor ? C.red : C.green, size: 44, accent: true, disabled: poor, hint: 'собрать на верстаке',
      onPress: () => { const r = act(t, 'forge_choose', {recipe: s.recipe, opts: s.opts, ...(s.job ? {job: s.job} : {})}, 'Узлы выданы. Вложите материал в станок'); if (r.ok) { s.recipe = null; s.job = null; } return r; }});
  }
  function weapon(ui, t, C) {
    const s = t.st, w = data.weapons[s.recipe];
    w.slots.forEach((sl, i) => {
      const y = 186 + i * 58, k = (ui.w - 262) / 3;
      ui.text(sl.name, 34, y + 39, 40, C.dim, {weight: 600, max: 210});
      sl.opts.forEach((o, j) => {
        const def = data.parts[o], on = (s.opts[sl.slot] ?? '') === o;
        ui.button({id: `o:${sl.slot}:${o}`, x: 236 + j * k, y, w: k - 10, h: 52, text: def ? def.short : 'нет', size: 38, on, align: 'left', pad: 24, hint: def ? def.name : 'без насадки', color: on ? C.cyan : C.text, onPress: sl.opts.length > 1 ? () => { s.opts[sl.slot] = o; } : undefined});
      });
    });
    const ids = idsOf(s), parts = Object.fromEntries(ids.map((id) => [data.parts[id].slot, {id, q: qOf(id)}]));
    const was = numbersOf(data, s.recipe, null), n = numbersOf(data, s.recipe, parts);
    const y0 = 186 + w.slots.length * 58 + 6;
    ui.rect(28, y0, ui.w - 56, 2, C.line);
    const g = ids.reduce((a, id) => a + data.parts[id].g, 0), gw = Object.values(w.factory).reduce((a, id) => a + data.parts[id].g, 0);
    [...SAY.map(([nm, f, d, u, less]) => [nm, f(n), f(was), d, u, less]), ['масса', g / 1000, gw / 1000, 1, ' кг', 1]].forEach(([nm, v, b, d, u, less], i) => {
      const x = 34 + (i % 4) * 306, y = y0 + 42 + Math.floor(i / 4) * 46, eq = Math.abs(v - b) < 0.5 * 10 ** -d, better = less ? v < b : v > b;
      const dx = ui.text(nm, x, y, 34, C.dim, {weight: 500});
      ui.text(num(v, d) + u, x + dx + 10, y, 36, eq ? C.text : better ? COLS.good : COLS.bad, {weight: 700});
    });
    needLine(ui, t, C, ids, 696);
    bottom(ui, t, C, ids);
  }
  function modul(ui, t, C) {
    const s = t.st, m = data.modules[s.recipe], q = qOf(m.parts[0]);
    ui.text(m.text, 34, 236, 46, C.text, {weight: 700});
    ui.text(`Ставится: ${TARGET[m.target]}. Действует, пока стоит.`, 34, 290, 38, C.dim, {weight: 500});
    Object.keys(m.effect).forEach((k, i) => {
      const d = data.stats[STAT(k)], b = d.base ?? 100, v = b * moduleFactor(data, s.recipe, k, q), y = 366 + i * 70;
      ui.text(d.name, 34, y, 42, C.text); ui.text(`${num(b)} ${d.unit}`, 640, y, 42, C.dim, {align: 'right'}); ui.text('→', 676, y, 42, C.dim); ui.text(`${num(v, v < 100 ? 1 : 0)} ${d.unit}`, 736, y, 50, COLS.good, {weight: 700});
    });
    ui.text('Четыре части:', 34, 530, 38, C.dim);
    m.parts.forEach((id, i) => ui.text(`${i + 1}. ${data.parts[id].name}`, 34 + (i % 2) * 610, 584 + Math.floor(i / 2) * 50, 38, C.text, {weight: 500, max: 590}));
    needLine(ui, t, C, m.parts, 696);
    bottom(ui, t, C, m.parts);
  }

  // ---- the order on the bench
  const STATE = {wait: 'ждёт станка', making: 'в станке', tray: 'на мате', placed: 'крепится', fixed: 'стоит'};
  /** The opened weapon: what stands, and what a free place can take from the shelf. */
  function service(ui, t, C, o) {
    const w = data.weapons[o.recipe], free = w.slots.filter((sl) => !o.parts.some((p) => p.slot === sl.slot)), sp = st().bench.spares ?? {};
    ui.text(o.parts.some((p) => p.state !== 'fixed') ? 'Поставьте узел с мата на место' : free.some((sl) => !sl.opts.includes('')) ? 'Выберите узел: он придёт по лотку' : 'Снимайте узлы руками: держите E на узле', 34, 234, 44, C.cyan, {weight: 700, max: ui.w - 68});
    w.slots.forEach((sl, i) => {
      const y = 254 + i * 74, p = o.parts.find((x) => x.slot === sl.slot), opts = sl.opts.filter(Boolean), k = (ui.w - 262) / 3;
      ui.text(sl.name, 34, y + 46, 40, C.dim, {weight: 600, max: 200});
      if (p) { ui.rect(236, y + 4, ui.w - 264, 62, p.state === 'fixed' ? '#0f2a1f' : C.panel, 8); ui.text(data.parts[p.id].name, 262, y + 46, 38, C.text, {max: 660}); ui.text(STATE[p.state], ui.w - 170, y + 46, 34, p.state === 'fixed' ? C.green : C.amber, {align: 'right'}); ui.text(String(p.q), ui.w - 52, y + 46, 38, p.q > SHOP ? C.green : C.dim, {align: 'right', weight: 700}); return; }
      opts.forEach((id, j) => ui.button({id: `s:${sl.slot}:${id}`, x: 236 + j * k, y: y + 4, w: k - 10, h: 62, text: data.parts[id].short, right: `${sp[id] ?? '—'} кр`, size: 38, align: 'left', pad: 20, accent: true, disabled: R.wallet() < (sp[id] ?? 0), hint: `узел с полки: ${data.parts[id].name.toLowerCase()}`, onPress: () => act(t, 'forge_spare', {part: id}, 'Узел на мате: ведите к гнезду')}));
    });
    ui.text('Когда всё стоит, нажмите E на корпусе: проверка', 34, 752, 38, C.dim, {max: ui.w - 68});
  }
  function progress(ui, t, C, o) {
    if (o.kind === 'service' && o.phase === 'build') return service(ui, t, C, o);
    const n = o.parts.length, h = Math.min(66, 400 / n);
    const say = o.phase === 'load' ? 'Вложите материал в приёмник станка' : o.phase === 'ready' ? 'Готово: заберите с верстака' : o.arm != null ? 'Собирает рука верстака' : 'Соберите руками или нажмите «Рука»';
    ui.text(say, 34, 234, 44, C.cyan, {weight: 700, max: ui.w - 68});
    o.parts.forEach((p, i) => {
      const y = 254 + i * h, on = p.state === 'fixed';
      ui.rect(28, y + 2, ui.w - 56, h - 6, on ? '#0f2a1f' : C.panel, 8);
      ui.text(data.parts[p.id].name, 52, y + h * 0.66, 38, C.text, {max: 760}); ui.text(STATE[p.state], ui.w - 230, y + h * 0.66, 36, on ? C.green : p.state === 'making' ? C.amber : C.dim, {align: 'right'}); ui.text(String(p.q), ui.w - 52, y + h * 0.66, 38, p.q > SHOP ? C.green : C.dim, {align: 'right', weight: 700});
    });
    if (o.phase === 'load') {
      const x = o.need.map((k) => `${{alloy: 'сплав', metal: 'сталь', crystal: 'кристалл'}[k.good]} ${Math.round(k.have / data.stock[k.good].g)} из ${Math.round(k.g / data.stock[k.good].g)}`).join(' · ');
      ui.text(`Вложено: ${x}`, 34, 696, 38, C.text);
      ui.button({id: 'cancel', x: 28, y: 712, w: 420, h: 76, text: 'Отменить', size: 42, onPress: () => act(t, 'forge_cancel', {}, 'Заказ отменён, деньги вернулись')});
    } else if (o.phase === 'build' && o.arm == null) ui.button({id: 'arm', x: 28, y: 712, w: 700, h: 76, text: 'Рука: собрать самой', right: `${st().bench.arm_fee} кр`, size: 42, accent: true, onPress: () => act(t, 'forge_arm', {}, 'Рука собирает')});
  }

  // ---- what the person has
  function passport(card) {
    const m = card.module ?? {}, q = m.q ?? (m.parts ? Math.round(Object.values(m.parts).reduce((a, p) => a + p.q, 0) / Object.values(m.parts).length) : SHOP);
    return [`качество ${q}`, m.own ? 'свой металл' : null, m.vein || null].filter(Boolean).join(' · ');
  }
  function items(ui, t, C) {
    const rows = [...(st().items ?? []).map((c) => ({c})), ...(st().fitted ?? []).map((f) => ({f}))];
    if (!rows.length) { ui.wrap('Сделанного пока нет. Соберите карабин или модуль: паспорт с жилой, плавкой и вашими руками будет здесь.', 34, 262, ui.w - 68, 42, C.dim); return; }
    ui.list('items', 28, 192, ui.w - 56, 590, rows, 142, ({c, f}, x, y, w) => {
      ui.rect(x, y + 4, w, 132, C.panel, 10);
      if (f) {
        const id = f.module?.module, m = data.modules[id], who = f.target.startsWith('car:') ? `машина ${f.target.slice(4)}` : TARGET[f.target] ?? f.target;
        ui.text(f.name, x + 26, y + 56, 44, C.text, {weight: 700, max: w - 380}); ui.text(`стоит: ${who} · качество ${f.module?.q ?? SHOP}`, x + 26, y + 108, 36, C.green, {weight: 500, max: w - 380});
        if (m?.target === 'suit') ui.button({id: `off:${f.thing}`, x: x + w - 330, y: y + 28, w: 304, h: 82, text: 'Снять', size: 42, align: 'center', onPress: () => act(t, 'forge_unfit', {thing: f.thing}, 'Модуль снят')});
        return;
      }
      const m = c.module?.type === 'module' ? data.modules[c.module.module] : null;
      ui.text(c.name, x + 26, y + 56, 44, C.text, {weight: 700, max: w - 380}); ui.text(`${passport(c)} · ${kg(c.g)} кг`, x + 26, y + 108, 36, C.dim, {weight: 500, max: w - 380});
      if (c.kind === 'weapon') ui.button({id: `open:${c.id}`, x: x + w - 330, y: y + 28, w: 304, h: 82, text: 'На верстак', size: 42, align: 'center', accent: true, onPress: () => act(t, 'forge_open', {thing: c.id}, 'Держите узел, чтобы снять его')});
      else if (m?.target === 'suit') ui.button({id: `fit:${c.id}`, x: x + w - 330, y: y + 28, w: 304, h: 82, text: 'Надеть', size: 42, align: 'center', accent: true, onPress: () => act(t, 'forge_fit', {thing: c.id}, 'Модуль стоит в скафандре')});
      else if (m) ui.text(m.target === 'car' ? 'ставят у машины' : 'ставят у корабля', x + w - 26, y + 82, 36, C.amber, {align: 'right'});
    });
  }

  // ---- paid orders
  function orders(ui, t, C, jobs) {
    ui.list('jobs', 28, 192, ui.w - 56, 590, jobs, 194, (j, x, y, w) => {
      ui.rect(x, y + 4, w, 184, j.status === 'taken' ? C.panel2 : C.panel, 10);
      ui.text(j.title, x + 26, y + 56, 44, C.text, {weight: 700, max: w - 380}); ui.text(`${j.pay} кр`, x + w - 26, y + 58, 48, C.green, {align: 'right', weight: 700});
      ui.wrap(j.text, x + 26, y + 104, w - 390, 34, C.dim, {lines: 3});
      const B = {x: x + w - 330, y: y + 88, w: 304, h: 84, size: 42, align: 'center', accent: true};
      if (j.status === 'open') ui.button({...B, id: `take:${j.id}`, text: 'Взять', onPress: () => act(t, 'forge_job_take', {id: j.id}, j.kind === 'repair' ? 'Машина ждёт во дворе, место 3' : 'Заказ ваш: соберите и сдайте')});
      else if (j.status === 'taken' && j.kind === 'module') {
        const has = (st().items ?? []).some((c) => c.module?.module === j.module && (c.module?.q ?? SHOP) >= (j.min_q ?? 0));
        if (has) ui.button({...B, id: `hand:${j.id}`, text: 'Сдать', onPress: () => act(t, 'forge_job_hand', {id: j.id}, `Заказ сдан, ${j.pay} кр`)});
        else ui.button({...B, id: `make:${j.id}`, text: 'Собрать', disabled: !!order(), onPress: () => { t.st.tab = 'make'; open(t, j.module); t.st.job = j.min_q ? null : j.id; }});
      } else ui.text(j.status === 'taken' ? 'в работе: двор, место 3' : 'сдан', x + w - 26, y + 140, 36, j.status === 'taken' ? C.amber : C.green, {align: 'right'});
    });
  }
  void bench; void plural;
}
