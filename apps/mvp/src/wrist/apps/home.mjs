// «Главная»: the suit, the place, the task in hand with its next step, the
// last messages, standing with the organisations.
import {C, T, icon, tone, alpha, dist as fmt, span, ago, groups, credits, cap1} from '../style.mjs';

/** The long rank in one word, for the narrow strip. */
const RANK_SHORT = {'под подозрением': 'подозрение', 'лицо компании': 'лицо'};

export function createHomeApp(X) {
  const {m} = X;
  const L = 872, GAP = 20; // the left column

  /** Nothing in hand: what the district offers nearest of all. */
  function offer(ui, x, y, w, h, t) {
    const top = X.card(ui, {x, y, w, h, title: 'Свободны. Есть дело', icon: t.icon, right: t.pay ? credits(t.pay) : null, rightColor: C.green});
    ui.field(x, y, w, h, () => {
      ui.text(t.title, x + 24, top + 36, T.l, C.text, {weight: 650, max: w - 48});
      ui.wrap(t.text ?? '', x + 24, top + 86, w - 48, T.s, C.soft, {weight: 450, lines: 2, lh: 1.2});
      X.button(ui, {id: 'home:offer', x: x + w - 264, y: y + h - 70, w: 240, h: 52, text: 'Подробнее', icon: 'tasks', main: true, onPress: () => X.go('tasks', {id: t.id})});
    });
  }
  function task(ui, x, y, w, h) {
    const all = m.tasks(), t = m.trackedTask(all), free = t ? null : all.find((q) => q.group === 'open' && q.src === 'story') ?? all.find((q) => q.group === 'open' && q.src === 'job') ?? all.find((q) => q.group === 'open' && q.src !== 'work');
    if (free) { offer(ui, x, y, w, h, free); return; }
    const top = X.card(ui, {x, y, w, h, title: t ? t.kind : 'Задание', icon: t?.icon ?? 'tasks', right: t?.pay ? credits(t.pay) : null, rightColor: C.green, tint: t?.group === 'active' ? C.cyan : null});
    if (!t) { ui.text('Дел пока нет', x + 24, top + 34, T.l, C.text, {weight: 650}); ui.text('Работа ждёт на досках и у людей округа.', x + 24, top + 82, T.s, C.soft, {weight: 450}); return; }
    ui.field(x, y, w, h, () => {
      ui.text(t.title, x + 24, top + 36, T.l, C.text, {weight: 650, max: w - 48});
      const done = t.steps.filter((s) => s.done).length, n = t.steps.length;
      if (t.now) {
        icon(ui.ctx, 'right', x + 40, top + 76, 30, C.cyan, 2.2);
        ui.wrap(t.now.text, x + 66, top + 87, w - 96, T.s, C.text, {weight: 500, lines: 2, lh: 1.2});
      }
      // From the right: what to do first. A story one woke up in still waits to be taken as a job.
      const d = X.wayTo(t.target), asks = !!(t.raw?.asks && t.take), set = [];
      if (asks) set.push({id: 'home:take', text: 'Взять наряд', icon: 'check', main: true, onPress: () => X.take(t)});
      if (t.target) set.push({id: 'home:show', text: d !== null ? `На карте · ${fmt(d)}` : 'На карте', icon: 'map', main: !asks, onPress: () => X.go('map', {target: t.target})});
      if (!asks) set.push({id: 'home:tasks', text: 'Все задания', onPress: () => X.go('tasks', {id: t.id})});
      let left = x + w - 10;
      for (const b of set) { const bw = Math.ceil(ui.measure(b.text, T.xs, 650)) + (b.icon ? 88 : 46); left -= bw + 14; X.button(ui, {...b, x: left, y: y + h - 74, w: bw, h: 52}); }
      if (n) {
        const nw = ui.text(`${done} из ${n}`, x + 24, y + h - 38, T.xs, C.dim, {weight: 600}) + 18, sw = Math.min(44, (left - 24 - x - 24 - nw) / n);
        for (let i = 0; i < n; i++) ui.rect(x + 24 + nw + i * sw, y + h - 51, sw - 7, 8, i < done ? C.green : t.steps[i] === t.now ? C.cyan : C.track, 4);
      }
    });
  }

  function gauge(ui, x, y, w, ic, name, big, unit, k, bad) {
    const col = bad ? (k < 0.12 ? C.red : C.amber) : C.cyan;
    icon(ui.ctx, ic, x + 20, y + 30, 40, bad ? col : C.soft, 1.7);
    const tw = ui.text(big, x + 48, y + 52, T.xl, bad ? col : C.text, {weight: 600});
    if (unit) ui.text(unit, x + 54 + tw, y + 52, T.xs, C.dim, {weight: 500});
    ui.bar(x, y + 78, w, 10, k, col, C.track);
    ui.text(name, x, y + 119, T.xs, bad ? col : C.dim, {weight: 500, max: w});
  }
  function suit(ui, x, y, w, h) {
    const p = m.person();
    const top = X.card(ui, {x, y, w, h, title: 'Скафандр', icon: 'heart', right: p.breathing === 'room' ? 'дышите воздухом помещения' : p.breathing === 'suit' ? 'дышите из баллона' : null});
    const list = [['heart', 'Здоровье', String(Math.round(p.health)), '%', p.health / 100, p.health < 35]];
    if (p.water !== null) list.push(['water', p.water < 25 ? 'Пора попить' : 'Вода в теле', String(Math.round(p.water)), '%', p.water / 100, p.water < 25]);
    if (p.air !== null) { const mn = p.air / 60; list.push(['air', p.air / p.airMax < 0.2 ? 'Мало воздуха' : 'Воздух', String(Math.round(mn)), 'мин', p.air / p.airMax, p.air / p.airMax < 0.2]); }
    if (p.armour !== null && list.length < 4) list.push(['law', 'Защита', String(Math.round(p.armour)), '', p.armour / 20, false]);
    if (p.battery !== null && list.length < 4) list.push(['bolt', `Заряд · запасных ${p.spares ?? 0}`, String(p.battery), '', Math.min(1, p.battery / 24), p.battery < 3]);
    const cw = (w - 48 - (list.length - 1) * 28) / list.length;
    list.forEach((g, i) => ui.field(x + 24 + i * (cw + 28), y, cw, h, () => gauge(ui, x + 24 + i * (cw + 28), top - 2, cw, ...g)));
  }

  function where(ui, x, y, w, h) {
    const p = m.where(), map = X.dev.map, hh0 = map.look();
    // The ground round the reader, dark on the left where the words are.
    const base = p.xz ? 'district' : p.place && !p.aboard ? p.place : null;
    if (base) {
      const at = p.xz ?? [hh0.local[0], hh0.local[2]], head = p.xz ? hh0.head : hh0.lhead, town = X.towns.get(base), own = town?.ready ? town.partOf([hh0.local[0], hh0.feet, hh0.local[2]]) : null;
      const part = own && town.root(own), k = part ? 1.5 : p.place ? (p.room ? 3.2 : 1.35) : 0.13; // on a tier: what lies under it
      map.mini(ui, {x, y, w, h}, {base, at, k, part, here: p.place, feet: hh0.feet, level: p.place ? map.surface.levelOf(p.place, p.place, hh0.feet) : 0, me: {at, head}, dim: [0.96, 0.2], shift: [0.8, 0.5], radius: 16});
      const c = ui.ctx, low = c.createLinearGradient(0, y + h - 96, 0, y + h - 44); // the last line stands on the dark
      low.addColorStop(0, 'rgba(9,22,29,0)'); low.addColorStop(1, 'rgba(9,22,29,0.94)');
      c.fillStyle = low; c.beginPath(); c.roundRect(x, y + h - 96, w, 96, [0, 0, 16, 16]); c.fill();
    }
    const top = X.card(ui, {x, y, w, h, title: 'Вы здесь', icon: 'pin', id: 'home:where', onPress: () => X.go('map', {})});
    ui.field(x, y, w, h, () => {
      const hh = ui.wrap(p.title, x + 24, top + 32, w - 48, T.m, C.text, {weight: 650, lines: 2, lh: 1.16});
      ui.text(p.sub, x + 24, top + 32 + hh + 6, T.xs, C.soft, {weight: 500, max: w - 48});
      const t = m.target;
      if (t) {
        const d = X.wayTo(t);
        icon(ui.ctx, 'target', x + 40, y + h - 37, 30, C.route, 2);
        const s = fmt(d ?? NaN), dw = ui.measure(s, T.xs, 600);
        ui.text(t.place && t.place === p.place ? t.name : m.shortOf(t), x + 66, y + h - 27, T.xs, C.text, {weight: 600, max: w - 118 - dw}); ui.text(s, x + w - 24, y + h - 27, T.xs, C.route, {align: 'right', weight: 600});
      } else if (p.near && p.xz && !p.node) { icon(ui.ctx, 'route', x + 40, y + h - 37, 30, C.dim, 2); ui.text(`Ближе всех: ${p.near.short}, ${fmt(p.nearD)}`, x + 66, y + h - 27, T.xs, C.dim, {weight: 500, max: w - 90}); } else { icon(ui.ctx, 'map', x + 40, y + h - 37, 30, C.dim, 2); ui.text('Открыть карту', x + 66, y + h - 27, T.xs, C.dim, {weight: 500}); }
    });
  }

  function wallet(ui, x, y, w, h) {
    const top = X.card(ui, {x, y, w, h, title: 'Счёт', icon: 'credit', id: 'home:wallet', onPress: () => X.go('comm', {filter: 'money'})});
    const tw = ui.text(groups(m.wallet), x + 24, top + 48, T.xl, C.text, {weight: 600});
    ui.text('кр', x + 34 + tw, top + 48, T.m, C.dim, {weight: 500});
    const l = m.W?.ledger?.[0];
    if (h < 170) return;
    ui.field(x, y, w, h, () => {
      if (!l) { ui.text('Платежей ещё не было', x + 24, y + h - 28, T.xs, C.dim, {weight: 500}); return; }
      ui.text(`${l.credits > 0 ? '+' : '−'}${groups(Math.abs(l.credits))}`, x + w - 24, top + 48, T.m, l.credits > 0 ? C.green : C.amber, {align: 'right', weight: 600});
      ui.text(l.why, x + 24, y + h - 28, T.xs, C.soft, {weight: 500, max: w - 48, min: 27.4});
    });
  }

  function messages(ui, x, y, w, h) {
    const fit = Math.max(1, Math.floor((h - 72) / 74)), list = m.messages(Math.min(3, fit));
    const top = X.card(ui, {x, y, w, h, title: 'Сообщения', icon: 'comm', right: m.unread ? `новых: ${m.unread}` : null, rightColor: C.cyan});
    if (!list.length) { ui.text('Пока тихо', x + 24, top + 34, T.m, C.soft, {weight: 600}); ui.text('Сюда приходят вести округа, оплата и новые шаги заданий.', x + 24, top + 80, T.xs, C.dim, {weight: 450, max: w - 48}); return; }
    const rh = Math.min(86, (h - 76) / Math.min(3, fit));
    list.forEach((e, i) => {
      const ry = top - 4 + i * rh;
      const hv = ui.hot({id: `home:msg${i}`, x: x + 10, y: ry, w: w - 20, h: rh - 4, onPress: () => X.go('comm', {key: e.key}), hint: 'прочитать'});
      if (hv) ui.rect(x + 10, ry, w - 20, rh - 4, C.card2, 10);
      const col = tone(e.tone);
      ui.rect(x + 24, ry + 12, 50, 50, alpha(col === C.dim ? '#8ba3af' : col, 0.14), 12); icon(ui.ctx, e.icon, x + 49, ry + 37, 32, col, 1.9);
      ui.field(x, ry, w, rh, () => {
        const tm = ago(m.t - e.t), tw = ui.text(tm, x + w - 28, ry + 32, T.xs, C.dim, {align: 'right', weight: 500});
        ui.text(cap1(e.who), x + 92, ry + 32, T.xs, C.dim, {weight: 600, max: w - 140 - tw});
        ui.text(e.text, x + 92, ry + 68, T.s, C.text, {weight: 550, max: w - 120});
      });
    });
  }

  function standing(ui, x, y, w, h) {
    const top = X.card(ui, {x, y, w, h, title: 'Как к вам относятся', icon: 'law', id: 'home:law', onPress: () => X.go('law', {})});
    const list = m.ranks(), rh = (h - 84) / Math.max(1, list.length);
    // One width for every bar: the widest word leaves the room.
    const words = list.map((o) => RANK_SHORT[o.rank] ?? o.rank);
    const bw = Math.max(60, Math.min(130, w - 244 - Math.max(0, ...words.map((s) => ui.measure(s, T.xs, 600)))));
    list.forEach((o, i) => {
      const ry = top - 2 + i * rh;
      ui.rect(x + 24, ry + rh / 2 - 11, 6, 22, o.color, 3);
      ui.text(o.short, x + 42, ry + rh / 2 + 10, T.xs, C.text, {weight: 550, max: 150});
      const word = words[i], bx = x + 196, c0 = bx + bw * (300 / 1300);
      ui.rect(bx, ry + rh / 2 - 4, bw, 8, C.track, 4);
      const k = Math.max(-300, Math.min(1000, o.n)), xk = c0 + bw * (k / 1300);
      const col = o.n < -50 ? C.red : o.n >= 50 ? C.green : C.soft;
      ui.rect(Math.min(c0, xk), ry + rh / 2 - 4, Math.max(4, Math.abs(xk - c0)), 8, col, 3);
      ui.rect(c0 - 1.5, ry + rh / 2 - 9, 3, 18, C.dim);
      ui.field(x, ry, w, rh, () => ui.text(word, x + w - 24, ry + rh / 2 + 10, T.xs, col, {align: 'right', weight: 600, max: w - 210}));
    });
  }

  /** One strip over the page: the law first, else a raid that goes on now. */
  function strip(ui, x, y, w, {id, ic, col, ink, s, go}) {
    const hv = ui.hot({id, x, y, w, h: 58, onPress: go, hint: 'подробнее'});
    ui.rect(x, y, w, 58, alpha(col, hv ? 0.28 : 0.17), 12); ui.frame(x, y, w, 58, alpha(col, 0.6), 1.5, 12);
    icon(ui.ctx, ic, x + 36, y + 29, 34, col, 2);
    ui.field(x, y, w, 58, () => ui.text(s, x + 66, y + 40, T.s, ink, {weight: 600, max: w - 90}));
    return 58 + 16;
  }
  function alarm(ui, x, y, w) {
    const l = m.law();
    if (!l.wanted && l.status === 'free' && !l.report) {
      const r = m.raids().find((q) => q.live), a = m.st?.aid;
      // The repairman whom one waits for: how long still.
      if (!r && a && ['ride', 'walk', 'work'].includes(a.phase)) return strip(ui, x, y, w, {id: 'home:aid', ic: 'repair', col: C.cyan, ink: C.text, s: a.phase === 'ride' ? `Ремонтник едет${Number.isFinite(a.eta_s) ? `: ${span(a.eta_s)}` : ''}` : 'Ремонтник у вашей машины', go: () => X.go('ships', {id: a.job?.car, aid: true})});
      if (!r) return 0;
      const me = m.where().xz, d = me ? Math.hypot(r.xz[0] - me[0], r.xz[1] - me[1]) : NaN;
      return strip(ui, x, y, w, {id: 'home:raid', ic: 'raid', col: C.amber, ink: '#ffe3b8', s: `${r.name}: ${r.word.replace(/^(.)/, (q) => q.toLowerCase())}${Number.isFinite(d) ? ` · ${fmt(d)}` : ''}`, go: () => X.go('map', {target: m.resolve({x: r.xz[0], z: r.xz[1], label: r.name})})});
    }
    const p = l.patrol, way = p && Number.isFinite(p.eta_s) ? ` Патруль: ${span(p.eta_s)}.` : p && ['search', 'chase'].includes(p.state) ? ' Патруль рядом.' : '';
    const s = l.status === 'prison' ? `Под стражей. Осталось ${span(l.left)}.` : p?.state === 'order' ? `Патруль требует остановиться: ${Math.ceil(p.left_s ?? 0)} с.` : l.status === 'arrest' ? 'Арест: стойте на месте.' : l.status === 'transport' ? 'Вас везут на каторгу «Тишина».'
      : l.report ? `Вас сдают: ${l.report.witness}, осталось ${Math.ceil(l.report.left_s)} с.` : l.status === 'escaped' ? `Беглец: вас ищут.${way}` : `В розыске: ${m.org(l.wanted?.org).name}.${way || (l.fine ? ` Штраф ${credits(l.fine)}.` : '')}`;
    return strip(ui, x, y, w, {id: 'home:wanted', ic: 'law', col: C.red, ink: '#ffd0cb', s, go: () => X.go('law', {})});
  }

  return {
    id: 'home', title: 'Главная', icon: 'home',
    /** The strip on top says it already. */
    get tellsLaw() { const l = m.law(); return l.status !== 'free' || !!l.wanted || !!l.report; },
    open() { X.dirty(); },
    leadTo: () => m.trackedTask()?.target ?? null,
    draw(ui, b) {
      const a = alarm(ui, b.x, b.y, b.w), y = b.y + a, rw = b.w - L - GAP;
      const h1 = 284, h2 = 208 - a * 0.1, h3 = b.h - a - h1 - h2 - GAP * 2, w2 = a ? 136 : h2; // under the strip the wallet gives its room to the organisations
      task(ui, b.x, y, L, h1); where(ui, b.x + L + GAP, y, rw, h1);
      suit(ui, b.x, y + h1 + GAP, L, h2); wallet(ui, b.x + L + GAP, y + h1 + GAP, rw, w2);
      messages(ui, b.x, y + h1 + h2 + GAP * 2, L, h3); standing(ui, b.x + L + GAP, y + h1 + w2 + GAP * 2, rw, h3 + h2 - w2);
    },
    sig() {
      const p = m.person(), w = m.where(), t = m.trackedTask(), hd = m.heading(), at = w.xz ?? w.eye;
      return `${Math.round(p.health)}|${Math.round(p.water ?? -1)}|${Math.round((p.air ?? 0) / 30)}|${p.breathing}|${w.title}|${w.sub}|${t?.id}|${t?.now?.text}|${Math.round((t?.target ? m.distTo(t.target) ?? 0 : 0) / 5)}|${m.feed.length}|${Math.floor(m.t / 20)}|${m.law().status}${m.law().wanted?.level ?? ''}${m.law().patrol || m.law().report ? Math.floor(m.t) : ''}|${m.raids().map((r) => r.phase).join('')}|${m.target ? Math.round(X.left() / 5) : ''}|${Math.round(Math.atan2(hd[1], hd[0]) * 9)}|${Math.round(at[0] / 2)}|${Math.round(at[1] / 2)}`;
    },
  };
}
