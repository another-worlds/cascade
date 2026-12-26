// The big bench's own screen (terminal `works_forge`): what to put together,
// out of which units and what the numbers become; what the person has made and
// fitted; the paid orders. It shows and sends, the core counts
// (region/forge.rs): the preview uses the same formula and the same data.
import {low} from './kit.mjs';

const SHOP = 500;
const num = (v, d = 0) => (+v).toFixed(d).replace('.', ',');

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
  ['дальность', (n) => n.range, 0, ' м', 0], ['разброс', (n) => (n.spread + (n.cone ?? 0)) * 5.52, 1, ' см', 1], ['темп', (n) => 60 / n.every, 0, ' в мин', 0], ['урон', (n) => Math.max(n.damage, n.charge_dmg) * (n.pellets ?? 1), 0, '', 0],
  ['в ячейке', (n) => Math.floor(Math.floor(n.battery) / Math.max(1, n.cost)), 0, '', 0], ['слышно за', (n) => n.heard, 0, ' м', 1], ['вскинуть', (n) => n.draw, 2, ' с', 1],
];
/** What changes most between two sets of numbers: «дальность 40 → 53 м · …». */
export function diffOf(was, n, count = 2) {
  const out = [];
  for (const [nm, f, d, u] of SAY) { const a = f(was), b = f(n); if (num(a, d) !== num(b, d)) out.push([Math.abs(b - a) / Math.max(1e-6, Math.abs(a)), `${nm} ${num(a, d)} → ${num(b, d)}${u}`]); }
  return out.sort((a, b) => b[0] - a[0]).slice(0, count).map((x) => x[1]).join(' · ');
}
const STAT = (k) => (k === 'damage' ? 'damage_in' : k);
/**
 * What a module (its passport) changes, as `module_effects` in region/forge.rs:
 * [what, factor, is it the price], the speed before the pull, the price last.
 */
export function changesOf(data, module) {
  const m = data.modules[module?.module], strong = module?.board === 'board_x', k = ((module?.q ?? SHOP) - SHOP) / SHOP;
  if (!m) return [];
  const main = Object.entries(strong ? m.boost : m.effect).map(([what, e]) => [what, (1 + e) * (1 + m.a * k * Math.sign(e)), false]).sort((a, b) => (a[0] === 'accel') - (b[0] === 'accel'));
  return strong ? [...main, ...Object.entries(m.cost).map(([what, e]) => [what, 1 + e, true])] : main;
}
/** The same in words: «жажда 100 → 65 %». */
export function effectOf(data, module, count = 2) {
  return changesOf(data, module).slice(0, count).map(([k, f]) => { const d = data.stats[STAT(k)], b = d.base ?? 100, v = b * f; return `${low(d.name)} ${num(b)} → ${num(v, v < 100 && Math.abs(v - Math.round(v)) > 0.05 ? 1 : 0)} ${d.unit}`; }).join(' · ');
}
/** A weapon on its tile: the class and what it is for. */
const WHAT = {shotgun: ['Дробовик', 'вблизи, веером'], smg: ['Пистолет-пулемёт', 'очередь, до 45 м'], carbine: ['Карабин', 'на все случаи'], rifle: ['Винтовка', 'заряд, до 220 м'], pistol: ['Пистолет', 'тихий, на бедре']};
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
  const idsOf = (s) => (data.weapons[s.recipe] ? data.weapons[s.recipe].slots.map((x) => s.opts[x.slot]).filter(Boolean) : data.modules[s.recipe].parts.map((id) => (id === 'board' ? s.opts.board ?? id : id)));
  /** What material a set of parts eats: {good: grams}. */
  function needOf(ids) { const n = {}; for (const id of ids) { const m = data.parts[id].make; if (m) n[m.good] = (n[m.good] ?? 0) + m.g; } return n; }
  const buyOf = (ids) => ids.reduce((a, id) => a + (st().bench?.prices?.[id] ?? data.parts[id].ready?.price ?? 0), 0);
  /** The quality the carried material would give a made part. */
  function qOf(id) { const m = data.parts[id].make; if (!m) return SHOP; const list = pieces(m.good); return list[0]?.quality ?? SHOP; }

  R.screen('forge', {
    reach: 2.6,
    title: (t) => { const o = order(), s = t.st; return s.tab && s.tab !== 'make' ? 'Большой верстак' : o ? o.name : s.recipe ? (data.weapons[s.recipe] ?? data.modules[s.recipe]).name : 'Выберите, что собрать'; },
    build(ui, t) {
      const s = t.st, C = ui.COL;
      s.tab ??= 'make';
      const jobs = st().jobs ?? [], mine = (st().items ?? []).length + (st().fitted ?? []).length;
      ui.tabs(28, 114, ui.w - 50, 62, [{id: 'make', label: 'Собрать'}, {id: 'items', label: mine ? `Моё: ${mine}` : 'Моё'}, {id: 'jobs', label: `Заказы: ${jobs.filter((j) => j.status === 'open' || j.status === 'taken').length}`}], s.tab, (id) => { s.tab = id; }, 40);
      if (s.tab === 'items') return items(ui, t, C);
      if (s.tab === 'jobs') return orders(ui, t, C, jobs);
      if (order()) return progress(ui, t, C, order());
      s.base = null;
      if (s.recipe) return data.weapons[s.recipe] ? weapon(ui, t, C) : modul(ui, t, C);
      return list(ui, t, C);
    },
  });

  // ---- what the bench can make
  function open(t, id) {
    const s = t.st;
    s.recipe = id; s.job = null; s.opts = data.weapons[id] ? {...data.weapons[id].start} : {};
  }
  function list(ui, t, C) {
    const tile = (id, x, y, w, h, name, sub, right, size, accent) => ui.button({id: `r:${id}`, x, y, w, h, text: name, sub, right, accent, size, pad: 22, hint: `открыть: ${name}`, onPress: () => open(t, id)});
    const own = pieces('alloy').filter((p) => p.module?.by === 'player').length, W = (ui.w - 56 - 24) / 3, V = (ui.w - 56 - 12) / 2;
    // The weapons by what they are for, near to far; what one has of his own melt makes a carbine first.
    ['shotgun', 'smg', 'carbine', 'rifle', 'pistol'].filter((id) => data.weapons[id]).forEach((id, i) => tile(id, 28 + (i % 3) * (W + 12), 186 + Math.floor(i / 3) * 92, W, 86, WHAT[id][0], WHAT[id][1], '', 39, own > 1 && id === 'carbine'));
    if (own) ui.wrap(`Свои слитки: ${own} — узлы выйдут лучше.`, 28 + 2 * (W + 12) + 8, 312, W - 16, 32, C.green, {lines: 2}); else ui.wrap('У каждого свои узлы и крепёж.', 28 + 2 * (W + 12) + 8, 312, W - 16, 32, C.dim, {lines: 2});
    ui.text('Модули', 34, 408, 38, C.dim, {weight: 700}); ui.rect(196, 394, ui.w - 224, 3, C.line);
    Object.entries(data.modules).forEach(([id, m], i) => {
      const v = Math.round((changesOf(data, {module: id})[0][1] - 1) * 100);
      tile(id, 28 + (i % 2) * (V + 12), 424 + Math.floor(i / 2) * 91, V, 85, m.name, `${TARGET[m.target]} · ${m.short}`, `${v > 0 ? '+' : '−'}${Math.abs(v)} %`, 39);
    });
  }

  /** The numbers of a weapon: what it was and what it becomes; the mass beside them. */
  function grid(ui, C, y0, was, n, gw, gn) {
    [...SAY.map(([nm, f, d, u, less]) => [nm, f(n), f(was), d, u, less]), ['масса', gn / 1000, gw / 1000, 1, ' кг', 1]].forEach(([nm, v, b, d, u, less], i) => {
      const x = 34 + (i % 4) * 306, y = y0 + Math.floor(i / 4) * 76, eq = num(v, d) === num(b, d), better = less ? v < b : v > b;
      ui.text(nm, x, y + 30, 34, C.dim, {weight: 500});
      const dx = eq ? 0 : ui.text(`${num(b, d)} →`, x, y + 67, 36, C.dim, {weight: 600}) + 10;
      ui.text(num(v, d) + u, x + dx, y + 67, 40, eq ? C.text : better ? COLS.good : COLS.bad, {weight: 700});
    });
  }
  const massOf = (ids) => ids.reduce((a, id) => a + (data.parts[id]?.g ?? 0), 0);
  /** What the person carries now of this kind: its numbers and its mass. */
  function nowOf(kind) {
    const n = R.st.arms?.guns?.[kind]?.gun ?? (kind === 'pistol' ? st().pistol : kind === 'carbine' ? st().gun : null), c = (st().items ?? []).find((x) => x.id && x.id === n?.thing);
    return {n: n ?? numbersOf(data, kind, null), g: c?.g ?? massOf(Object.values(data.weapons[kind].factory))};
  }

  function needLine(ui, t, C, ids, y) {
    const list = Object.entries(needOf(ids)), size = list.length > 2 ? 34 : 38;
    let x = 34;
    x += ui.text('Материал: ', x, y, size, C.dim);
    if (!list.length) { ui.text('не нужен', x, y, size, C.text); return; }
    list.forEach(([good, g], i) => {
      const d = data.stock[good], n = Math.ceil(g / d.g), have = pieces(good), lack = Math.max(0, n - have.length), price = st().bench?.stock?.[good]?.price;
      const nm = {alloy: 'сплав', metal: 'сталь', crystal: 'кристалл'}[good];
      x += ui.text(`${i ? ' · ' : ''}${nm} ×${n} `, x, y, size, C.text);
      x += ui.text(lack ? (t.st.job ? 'даёт цех' : `${price == null ? '—' : price * lack} кр`) : have[0].module?.by === 'player' ? `свой, ${list.length > 2 ? '' : 'качество '}${have[0].quality}` : 'есть', x, y, size, lack ? C.amber : C.green);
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
    const ids = idsOf(s), q = Object.fromEntries(ids.map((id) => [data.parts[id].slot, {id, q: qOf(id)}])), n = numbersOf(data, s.recipe, q), was = nowOf(s.recipe);
    w.slots.forEach((sl, i) => {
      const y = 184 + i * 53, k = (ui.w - 262) / 3;
      ui.text(sl.name, 34, y + 36, 40, C.dim, {weight: 600, max: 196});
      sl.opts.forEach((o, j) => {
        const def = data.parts[o], on = (s.opts[sl.slot] ?? '') === o, then = {...q}; if (def) then[sl.slot] = {id: o, q: qOf(o)}; else delete then[sl.slot];
        const d = on ? '' : diffOf(n, numbersOf(data, s.recipe, then));
        ui.button({id: `o:${sl.slot}:${o}`, x: 236 + j * k, y, w: k - 10, h: 47, text: def ? def.short : 'нет', size: 37, on, align: 'left', pad: 24, hint: d || (def ? def.name : 'без насадки'), color: on ? C.cyan : C.text, onPress: sl.opts.length > 1 ? () => { s.opts[sl.slot] = o; } : undefined});
      });
    });
    const y0 = 184 + w.slots.length * 53 + 3;
    ui.rect(28, y0, ui.w - 56, 2, C.line);
    grid(ui, C, y0, was.n, n, was.g, massOf(ids));
    needLine(ui, t, C, ids, 696);
    bottom(ui, t, C, ids);
  }
  function modul(ui, t, C) {
    const s = t.st, m = data.modules[s.recipe], ids = idsOf(s), q = qOf(ids[0]), k = (ui.w - 262) / 2;
    ui.text(m.text, 34, 236, 46, C.text, {weight: 700});
    ui.text(`Ставится: ${TARGET[m.target]}. Действует, пока стоит.`, 34, 288, 38, C.dim, {weight: 500});
    // The one choice of a module: a crystal on its board, stronger for a price.
    ui.text('Плата', 34, 352, 40, C.dim, {weight: 600});
    ['board', 'board_x'].forEach((id, i) => {
      const on = (s.opts.board ?? 'board') === id, no = i > 0 && !!s.job, [, plain] = changesOf(data, {module: s.recipe, q})[0], [, strong] = changesOf(data, {module: s.recipe, q, board: 'board_x'})[0];
      ui.button({id: `o:board:${id}`, x: 236 + i * k, y: 314, w: k - 10, h: 56, text: i ? 'с кристаллом, сильнее' : 'обычная', size: 38, on, align: 'left', pad: 24, disabled: no, color: no ? C.faint : on ? C.cyan : C.text, hint: i ? `сильнее на ${Math.round(Math.abs(strong - plain) * 100)} %, но есть цена` : 'без побочного', onPress: () => { s.opts.board = id; }});
    });
    changesOf(data, {module: s.recipe, q, board: s.opts.board}).forEach(([what, f, price], i) => {
      const d = data.stats[STAT(what)], b = d.base ?? 100, v = b * f, y = 432 + i * 58;
      ui.text(d.name, 34, y, 40, C.text); ui.text(`${num(b)} ${d.unit}`, 660, y, 40, C.dim, {align: 'right'}); ui.text('→', 690, y, 40, C.dim);
      const w = ui.text(`${num(v, v < 100 ? 1 : 0)} ${d.unit}`, 746, y, 46, price ? COLS.bad : COLS.good, {weight: 700});
      if (price) ui.text('цена', 746 + w + 24, y, 36, C.dim);
    });
    ui.rect(28, 578, ui.w - 56, 2, C.line);
    ids.forEach((id, i) => ui.text(`${i + 1}. ${data.parts[id].name}`, 34 + (i % 2) * 610, 614 + Math.floor(i / 2) * 42, 34, C.dim, {weight: 500, max: 590}));
    needLine(ui, t, C, ids, 698);
    bottom(ui, t, C, ids);
  }

  // ---- the order on the bench
  const STATE = {wait: 'ждёт станка', making: 'в станке', tray: 'на мате', placed: 'крепится', fixed: 'стоит'};
  /** The opened weapon: what stands, and what a free place can take from the shelf. */
  function service(ui, t, C, o) {
    const w = data.weapons[o.recipe], sp = st().bench.spares ?? {}, has = Object.fromEntries(o.parts.map((p) => [p.slot, {id: p.id, q: p.q}]));
    // What it was when it came to the bench; an empty place counts as before.
    if (t.st.base?.thing !== o.thing) t.st.base = {thing: o.thing, parts: has};
    const base = t.st.base.parts, full = (x) => { const r = {...base, ...x}; for (const sl of w.slots) if (sl.opts.includes('') && !x[sl.slot]) delete r[sl.slot]; return r; };
    const was = numbersOf(data, o.recipe, base), n = numbersOf(data, o.recipe, full(has)), mass = (x) => massOf(Object.values(x).map((p) => p.id));
    const nx = bench.next();
    ui.text(nx.here ?? nx.say, 34, 232, 46, C.cyan, {weight: 700, max: ui.w - 68});
    w.slots.forEach((sl, i) => {
      const y = 250 + i * 61, p = o.parts.find((x) => x.slot === sl.slot), opts = sl.opts.filter(Boolean), k = (ui.w - 262) / 3;
      ui.text(sl.name, 34, y + 40, 40, C.dim, {weight: 600, max: 196});
      if (p) { ui.rect(236, y, ui.w - 264, 54, p.state === 'fixed' ? '#0f2a1f' : C.panel, 8); ui.text(data.parts[p.id].name, 262, y + 39, 38, C.text, {max: 660}); ui.text(STATE[p.state], ui.w - 170, y + 39, 34, p.state === 'fixed' ? C.green : C.amber, {align: 'right'}); ui.text(String(p.q), ui.w - 52, y + 39, 38, p.q > SHOP ? C.green : C.dim, {align: 'right', weight: 700}); return; }
      opts.forEach((id, j) => ui.button({id: `s:${sl.slot}:${id}`, x: 236 + j * k, y, w: k - 10, h: 54, text: data.parts[id].short, right: `${sp[id] ?? '—'} кр`, size: 37, align: 'left', pad: 20, accent: true, disabled: R.wallet() < (sp[id] ?? 0), hint: diffOf(was, numbersOf(data, o.recipe, full({...has, [sl.slot]: {id, q: SHOP}}))) || `узел с полки: ${data.parts[id].name}`, onPress: () => act(t, 'forge_spare', {part: id}, 'Узел на мате: ведите к гнезду')}));
    });
    ui.rect(28, 618, ui.w - 56, 2, C.line);
    if (st().bench.gauge) return gauges(ui, C, st().bench.gauge, data.machines[o.recipe]);
    grid(ui, C, 618, was, n, mass(base), mass(full(has)));
  }
  /** A customer's weapon: what its two gauges showed and what the pairs mean. */
  function gauges(ui, C, ga, m) {
    const v = ga.ok ? [m.a.norm, m.b.norm] : ga.was;
    [m.a, m.b].forEach((x, i) => {
      const X = 34 + i * 270;
      ui.text(x.name, X, 656, 36, C.dim, {weight: 600, max: 250});
      ui.text(`${v[i]} ${x.unit}`, X, 726, 66, v[i] === x.norm ? COLS.good : COLS.bad, {weight: 700});
      ui.text(`норма ${x.norm}`, X, 774, 34, C.dim);
    });
    ui.rect(566, 634, 2, 148, C.line);
    m.causes.forEach((c, i) => {
      const y = 664 + i * 52;
      ui.text(`${c.a} ${m.a.unit} и ${c.b} ${m.b.unit}`, 596, y, 38, C.text, {weight: 700});
      ui.text(low(c.name), 846, y, 38, C.dim, {weight: 600, max: 400});
    });
  }
  function progress(ui, t, C, o) {
    if (o.kind === 'service' && o.phase === 'build') return service(ui, t, C, o);
    const n = o.parts.length, h = Math.min(66, 400 / n);
    const nx = bench.next(), job = o.kind === 'service' && (st().jobs ?? []).find((j) => j.id === o.job);
    ui.text(nx.here ?? nx.say, 34, 234, 46, C.cyan, {weight: 700, max: ui.w - 68});
    if (job) ui.button({id: 'hand', x: 28, y: 712, w: 700, h: 76, text: 'Сдать заказчику', right: `${job.pay} кр`, size: 42, accent: true, onPress: () => act(t, 'forge_job_hand', {id: job.id}, `Заказ сдан, ${job.pay} кр`)});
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
    return [`качество ${q}`, m.vein || (m.own ? 'свой металл' : null)].filter(Boolean).join(' · ');
  }
  function items(ui, t, C) {
    const rows = [...(st().items ?? []).map((c) => ({c})), ...(st().fitted ?? []).map((f) => ({f}))];
    if (!rows.length) { ui.wrap('Сделанного пока нет. Соберите карабин или модуль: паспорт с жилой, плавкой и вашими руками будет здесь.', 34, 262, ui.w - 68, 42, C.dim); return; }
    ui.list('items', 28, 192, ui.w - 56, 590, rows, 142, ({c, f}, x, y, w) => {
      ui.rect(x, y + 4, w, 132, C.panel, 10);
      if (f) {
        const id = f.module?.module, m = data.modules[id], who = f.target.startsWith('car:') ? `машина ${f.target.slice(4)}` : TARGET[f.target] ?? f.target;
        ui.text(f.name, x + 26, y + 56, 44, C.text, {weight: 700, max: w - 380}); ui.text(`стоит: ${who} · ${effectOf(data, f.module, 1)}`, x + 26, y + 108, 36, C.green, {weight: 500, max: w - 380});
        if (m?.target === 'suit') ui.button({id: `off:${f.thing}`, x: x + w - 330, y: y + 28, w: 304, h: 82, text: 'Снять', size: 42, align: 'center', onPress: () => act(t, 'forge_unfit', {thing: f.thing}, 'Модуль снят')});
        return;
      }
      const m = c.module?.type === 'module' ? data.modules[c.module.module] : null;
      ui.text(c.name, x + 26, y + 56, 44, C.text, {weight: 700, max: w - 380}); ui.text(m ? `${effectOf(data, c.module, 1)} · качество ${c.module.q ?? SHOP}` : passport(c), x + 26, y + 108, 36, C.dim, {weight: 500, max: w - 380, min: 32});
      if (c.kind === 'weapon') ui.button({id: `open:${c.id}`, x: x + w - 330, y: y + 28, w: 304, h: 82, text: 'На верстак', size: 42, align: 'center', accent: true, onPress: () => { const r = act(t, 'forge_open', {thing: c.id}, 'Держите узел, чтобы снять его'); if (r.ok) t.st.tab = 'make'; return r; }});
      else if (m?.target === 'suit') ui.button({id: `fit:${c.id}`, x: x + w - 330, y: y + 28, w: 304, h: 82, text: 'Надеть', size: 42, align: 'center', accent: true, onPress: () => act(t, 'forge_fit', {thing: c.id}, `Стоит: ${effectOf(data, c.module, 1)}`)});
      else if (m) ui.text(m.target === 'car' ? 'ставят у машины' : 'ставят у корабля', x + w - 26, y + 82, 36, C.amber, {align: 'right'});
    });
  }

  // ---- paid orders
  function orders(ui, t, C, jobs) {
    ui.list('jobs', 28, 192, ui.w - 56, 590, jobs, 147, (j, x, y, w) => {
      ui.rect(x, y + 3, w, 140, j.status === 'taken' ? C.panel2 : C.panel, 10);
      ui.text(j.title, x + 26, y + 48, 42, C.text, {weight: 700, max: w - 380}); ui.text(`${j.pay} кр`, x + w - 26, y + 50, 46, C.green, {align: 'right', weight: 700});
      ui.wrap(j.text, x + 26, y + 90, w - 390, 34, C.dim, {lines: 2});
      const B = {x: x + w - 330, y: y + 64, w: 304, h: 72, size: 42, align: 'center', accent: true};
      if (j.status === 'open') ui.button({...B, id: `take:${j.id}`, text: 'Взять', disabled: j.kind === 'weapon' && !!order(), hint: j.kind === 'weapon' && order() ? 'сначала закончите начатое на верстаке' : `взять: ${low(j.title)}`, onPress: () => { const r = act(t, 'forge_job_take', {id: j.id}, {repair: 'Машина ждёт во дворе, место 3', weapon: 'Карабин в ложементе верстака'}[j.kind] ?? 'Заказ ваш: соберите и сдайте'); if (r.ok && j.kind === 'weapon') t.st.tab = 'make'; return r; }});
      else if (j.status === 'taken' && j.kind === 'weapon') {
        if (order()?.phase === 'ready') ui.button({...B, id: `hand:${j.id}`, text: 'Сдать', onPress: () => act(t, 'forge_job_hand', {id: j.id}, `Заказ сдан, ${j.pay} кр`)});
        else ui.button({...B, id: `drop:${j.id}`, text: 'Отказаться', accent: false, hint: 'вернуть карабин как есть', onPress: () => act(t, 'forge_job_drop', {id: j.id}, 'Карабин вернули охране')});
      }
      else if (j.status === 'taken' && j.kind === 'module') {
        const has = (st().items ?? []).some((c) => c.module?.module === j.module && (c.module?.q ?? SHOP) >= (j.min_q ?? 0));
        if (has) ui.button({...B, id: `hand:${j.id}`, text: 'Сдать', onPress: () => act(t, 'forge_job_hand', {id: j.id}, `Заказ сдан, ${j.pay} кр`)});
        else ui.button({...B, id: `make:${j.id}`, text: 'Собрать', disabled: !!order(), onPress: () => { t.st.tab = 'make'; open(t, j.module); t.st.job = j.min_q ? null : j.id; }});
      } else ui.text(j.status === 'taken' ? 'в работе: двор, место 3' : 'сдан', x + w - 26, y + 112, 36, j.status === 'taken' ? C.amber : C.green, {align: 'right'});
    });
  }
}
