// The law's desk (kind `law`): what is written about the player, who saw it,
// what it costs and until when, a button to pay and one to work it off
// instead (law/amends.rs); and how the organisations of the district look at
// them: what is shut because of it, what opens it again, what comes next.
import {COL} from '../../ui/panel.mjs';

const credits = (n) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} кр`;
export const mmss = (s) => { const v = Math.max(0, Math.ceil(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };
/** Russian forms of a count: many(3, 'запись', 'записи', 'записей'). */
export const many = (n, one, few, lots) => { const d = n % 10, h = n % 100; return `${n} ${d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : lots}`; };
const ago = (s) => (s < 60 ? 'только что' : s < 3600 ? `${Math.floor(s / 60)} мин назад` : `${Math.floor(s / 3600)} ч назад`);
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;
const LEVEL = ['#7fd36b', COL.amber, COL.orange, COL.red];

export function addDesk(R) {
  const L = () => R.st.law ?? {}, orgs = R.data.orgs ?? {}, ranks = R.data.ranks ?? [], D = R.data.law;
  const now = () => R.st.t ?? 0;
  const open = (r) => r.status === 'open' || r.status === 'late';
  const at = (t) => R.g.frames[t.place].toSys(t.pos);

  function pay(t, extra) {
    const r = R.act('law_pay', extra, at(t), 2.8, {quiet: true});
    if (r.ok) R.screens.note(t, `Оплачено ${credits(r.credits)}. Запись закрыта`, true);
    return r;
  }
  /** Work for whom one wronged instead of money, or give that up. */
  function amends(t, id, quit = false) {
    const r = R.act('law_amends', {org: id, ...(quit ? {quit} : {})}, at(t), 2.8, {quiet: true});
    if (r.ok) R.screens.note(t, quit ? 'Отработка снята, срок оплаты снова идёт' : `Договор есть: в счёт идёт любая работа ${R.data.law?.amends?.whose?.[id] ?? ''}`, true);
    return r;
  }

  // ----- what stands on top: one word and what to do about it
  function verdict(l) {
    const sum = l.fine ?? 0, n = (l.crimes ?? []).filter(open).length;
    if (l.status === 'prison') return ['Вы под стражей', 'записи закроет срок', COL.red];
    if (l.level >= 2) return [`Розыск, уровень ${l.level}`, l.patrol && l.patrol.state !== 'leave' ? 'патруль уже в пути' : 'первый же пост вызовет патруль', COL.red];
    if (n && Object.keys(l.amends ?? {}).length) return ['Вы отрабатываете', `осталось ${credits(sum)}, розыска нет`, COL.cyan];
    if (n) return [many(n, 'открытая запись', 'открытые записи', 'открытых записей'), sum ? `к оплате ${credits(sum)}` : 'деньгами не закрыть', COL.amber];
    return ['За вами ничего нет', 'реестр Гарнизона чист', COL.green];
  }

  function record(ui, t, r, x, y, w, h) {
    const live = open(r), late = r.status === 'late', col = live ? LEVEL[r.level] ?? COL.red : COL.line;
    ui.rect(x, y + 6, w, h - 12, live ? COL.panel2 : COL.panel, 10);
    ui.rect(x, y + 16, 9, h - 32, col, 4);
    const sum = r.fine > 0 ? credits(r.fine) : '';
    const sw = sum ? ui.text(sum, x + w - 28, y + 60, 48, live ? col : COL.faint, {align: 'right', weight: 700}) + 30 : 0;
    ui.text(r.name, x + 34, y + 60, 48, live ? COL.text : COL.dim, {weight: 700, max: w - 80 - sw});
    ui.text(`${r.place_name || 'пустошь'}, ${ago(now() - r.t)} · видел ${r.witness || 'патруль'}`, x + 34, y + 112, 40, COL.dim, {weight: 500, max: w - 64});
    let word = {paid: 'Оплачено', served: 'Отбыто', erased: 'Стёрто', worked: 'Отработано'}[r.status] ?? '', c = COL.green;
    const can = live && r.fine > 0, no = L().way?.[r.org]?.no_here;
    if (live && r.work) {
      const a = L().amends?.[r.org];
      c = COL.cyan; word = `Отрабатывается, ждут ещё ${mmss(a?.left_s ?? 0)}`;
    } else if (live) {
      c = late ? COL.red : COL.amber;
      const left = r.due_t != null ? r.due_t - now() : null;
      word = late ? 'Просрочено, штраф удвоен' : left != null ? `Оплатить за ${mmss(left)}` : 'Деньгами не закрыть';
    }
    ui.text(word, x + 34, y + 166, 42, c, {weight: 600, min: 32, max: w - (can ? 660 : 60)});
    if (can) ui.button({id: `work:${r.id}`, x: x + w - 612, y: y + 124, w: 294, h: 62, text: r.work ? 'Снять' : 'Отработать', size: 42, align: 'center', disabled: !r.work && !!no, hint: r.work ? `Не отрабатывать: ${r.name.toLowerCase()}` : no ?? `Работой вместо денег: ${credits(r.fine)}, плата считается вдвое`, onPress: () => amends(t, r.org, !!r.work)});
    if (can) ui.button({id: `pay:${r.id}`, x: x + w - 306, y: y + 124, w: 284, h: 62, text: 'Оплатить', size: 42, align: 'center', accent: true, disabled: R.wallet() < r.fine, hint: `Оплатить: ${r.name.toLowerCase()}, ${credits(r.fine)}`, onPress: () => pay(t, {record: r.id})});
  }

  function records(ui, t, l) {
    const [a, b, col] = verdict(l), sum = l.fine ?? 0, list = (l.crimes ?? []).slice().sort((p, q) => (open(q) - open(p)) || q.t - p.t);
    const x = 28, w = ui.w - 56, bw = 470, payable = list.filter((r) => open(r) && r.fine > 0).length;
    ui.rect(x, 212, w, 116, COL.panel, 10); ui.rect(x, 222, 9, 96, col, 4);
    ui.text(a, x + 34, 266, 52, col, {weight: 700, max: w - 80 - (payable ? bw : 0)});
    ui.text(b, x + 34, 312, 38, COL.dim, {weight: 500, max: w - 80 - (payable ? bw : 0)});
    if (payable) ui.button({id: 'pay:all', x: x + w - bw - 14, y: 226, w: bw, h: 88, text: payable > 1 ? 'Оплатить всё' : 'Оплатить', right: credits(sum), rightColor: R.wallet() >= sum ? COL.green : COL.red, size: 40, accent: true, disabled: R.wallet() < sum || l.status === 'prison', hint: `Оплатить всё: ${credits(sum)}`, onPress: () => pay(t, {})});
    if (!list.length) {
      ui.wrap('Сюда попадает только то, что кто-то увидел и доложил. Свидетель звонит с браслета 12 секунд, караул — две.', x + 34, 430, w - 70, 44, COL.dim);
      ui.wrap('Маленькую запись закрывает штраф. Через 15 минут он удваивается один раз, и вас ищет патруль.', x + 34, 590, w - 70, 44, COL.faint);
      return;
    }
    ui.list('law-records', x, 338, w, ui.h - 350, list, 200, (r, rx, ry, rw, rh) => record(ui, t, r, rx, ry, rw, rh));
  }

  // ----- the organisations
  function org(ui, t, id, l, x, y, w, h) {
    const o = orgs[id] ?? {}, n = l.rep[id] ?? 0, i = ranks.reduce((s, r, k) => (n >= r.from ? k : s), 0), next = ranks[i + 1], gives = D.ranks?.[i + 1]?.gives, moved = l.moved?.[id];
    const col = n < -50 ? COL.red : n >= 50 ? COL.green : COL.text;
    ui.rect(x, y + 5, w, h - 10, COL.panel, 10); ui.rect(x, y + 15, 9, h - 30, o.color ?? COL.cyan, 4);
    const vw = ui.text(signed(n), x + w - 26, y + 56, 50, col, {align: 'right', weight: 700});
    const rw = ui.text(l.rank?.[id] ?? '', x + w - 50 - vw, y + 55, 42, col, {align: 'right', weight: 600});
    ui.text(o.name ?? id, x + 34, y + 56, 46, COL.text, {weight: 700, max: w - 110 - vw - rw});
    // From −1000 to 1000: the ranks' borders, the middle, the mark.
    const bx = x + 34, bw = w - 60, by = y + 78, k = (v) => bx + bw * (Math.max(-1000, Math.min(1000, v)) + 1000) / 2000;
    ranks.forEach((r, j) => { const p = k(r.from), q = j + 1 < ranks.length ? k(ranks[j + 1].from) : bx + bw; ui.rect(p + 2, by, q - p - 4, 18, j === i ? (n < -50 ? '#6e2c28' : '#1f6274') : '#16262e', 5); });
    ui.rect(k(n) - 5, by - 8, 10, 34, col, 4);
    const recent = moved && now() - moved.t < 600, way = l.way?.[id];
    if (way) {
      // What is shut because of it, what opens it again, and the button for that.
      const bw = 294, room = w - 64 - bw - 24;
      ui.text(way.shut.length ? `Закрыто: ${way.shut.join(', ')}` : `Штраф ${credits(way.fine)}`, x + 34, y + 142, 38, COL.red, {weight: 600, min: 30, max: room});
      ui.text(`${way.on ? 'Отрабатываете' : 'Вернуть'}: ${way.back}`, x + 34, y + 190, 36, way.on ? COL.cyan : COL.amber, {weight: 600, min: 28, max: room});
      ui.button({id: `org:${id}`, x: x + w - bw - 22, y: y + 122, w: bw, h: 76, text: way.on ? 'Снять' : 'Отработать', size: 42, align: 'center', accent: !way.on, disabled: !way.on && !!way.no_here, hint: way.on ? 'Больше не отрабатывать' : way.no_here ?? `Работать для них: ${o.name}`, onPress: () => amends(t, id, way.on)});
    } else if (recent) ui.text(`${signed(moved.d)}: ${moved.why}`, x + 34, y + 142, 38, moved.d < 0 ? COL.red : COL.green, {weight: 600, max: w - 64});
    else ui.text(next ? `Ещё ${next.from - n} до «${next.name}»: ${gives ?? ''}` : 'Выше некуда', x + 34, y + 142, 38, COL.dim, {weight: 500, max: w - 64});
  }
  function standing(ui, t, l) {
    const ids = Object.keys(orgs).filter((id) => l.rep?.[id] !== undefined);
    // Who shuts something is on top: that is what one came for.
    ids.sort((a, b) => !!l.way?.[b] - !!l.way?.[a]);
    ui.list('law-orgs', 28, 208, ui.w - 56, ui.h - 220, ids, ids.some((id) => l.way?.[id]) ? 216 : 164, (id, x, y, w, h) => org(ui, t, id, l, x, y, w, h));
  }

  R.screen('law', {
    title: (t) => (t.place === 'prison' ? 'Реестр · канцелярия' : 'Реестр Гарнизона'),
    reach: 2.8,
    build(ui, t) {
      const l = L(), st = t.st, n = (l.crimes ?? []).filter(open).length;
      st.tab ??= 'records';
      ui.tabs(28, 116, ui.w - 56, 80, [{id: 'records', label: n ? `Записи: ${n}` : 'Записи'}, {id: 'rep', label: 'Репутация'}], st.tab, (id) => { st.tab = id; }, 44);
      if (st.tab === 'rep') standing(ui, t, l); else records(ui, t, l);
    },
  });
}
