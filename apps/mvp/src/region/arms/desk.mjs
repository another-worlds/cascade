// The desk of an armoury (terminal kind `arms`): what was taken off the rack
// is paid for here, what the player made or brought is sold here. The price
// follows the quality, falls with every piece of a kind that the node has
// taken and comes back with time: both numbers stand on the button. The core
// counts (region/arms/shop.rs, sales.rs).
import {numbersOf} from '../forge/screen.mjs';

const money = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} кр`;
const num = (v, d = 0) => (+v).toFixed(d).replace('.', ',');

export function createDesk(R) {
  const D = R.data.arms, W = R.data.forge;
  const shopAt = (place) => D.shops.find((s) => s.place === place), live = (id) => R.st.arms?.shops?.find((x) => x.id === id);
  const act = (t, kind, extra, ok) => {
    const r = R.act(kind, extra, R.frameOf(t.place).toSys(t.pos), 2.7, {quiet: true});
    if (r.ok) R.screens.note(t, ok(r), true, 5);
    return r;
  };
  const thing = (id) => { const p = R.st.person ?? {}; return [p.hand, p.hands, p.sling, p.sling2, p.hip, ...(p.belt ?? []), ...(p.back?.items ?? [])].find((x) => x?.id === id) ?? null; };
  /** A weapon in one line: what it does. */
  function say(d) {
    if (!d || !W.weapons[d.kind]) return d?.kind === 'part' ? 'узел' : d?.module?.type === 'module' ? 'модуль' : '';
    const n = numbersOf(W, d.kind, d.module?.parts ?? null), pel = n.pellets > 1 ? `${num(n.pellets)}×${num(n.damage)}` : num(Math.max(n.damage, n.charge_dmg));
    return `${num(n.range)} м · урон ${pel} · ${num(Math.floor(Math.floor(n.battery) / Math.max(1, n.cost)))} выстр.`;
  }

  R.screen('arms', {
    reach: 2.6,
    title: (t) => shopAt(t.place)?.name ?? 'Оружие',
    build(ui, t) {
      const C = ui.COL, s = shopAt(t.place), S = s && live(s.id);
      if (!s || !S) { ui.text('Связи нет', 34, 200, 46, C.dim); return; }
      if (S.shut) {
        ui.text('Не торгуют', 34, 200, 60, C.amber, {weight: 700}); ui.wrap(S.shut[0].toUpperCase() + S.shut.slice(1), 34, 290, ui.w - 68, 46, C.text);
        ui.wrap(s.id === 'armoury' ? 'Имя с «Кордоном» растёт за охрану грузов, за их рейсы и за чистое дело у закона.' : 'Имя растёт делом.', 34, 520, ui.w - 68, 40, C.dim); return;
      }
      const un = Object.entries(R.st.arms?.unpaid ?? {}).filter(([, u]) => u.shop === s.id), items = R.st.arms?.sell?.shop === s.id ? R.st.arms.sell.items : [];
      let y = 116;
      if (s.rack) {
        // To pay.
        if (un.length) {
          const sum = un.reduce((a, [, u]) => a + u.price, 0), poor = R.wallet() < sum;
          ui.text('К оплате', 34, y + 46, 42, C.dim, {weight: 700});
          un.slice(0, 2).forEach(([id, u], i) => {
            const yy = y + 62 + i * 92;
            ui.rect(28, yy, ui.w - 56, 86, C.panel2, 10); ui.text(u.name, 54, yy + 40, 42, C.text, {weight: 700, max: 820}); ui.text(money(u.price), ui.w - 54, yy + 54, 46, poor ? C.red : C.text, {align: 'right', weight: 700}); ui.text(say(thing(id)), 54, yy + 76, 31, C.dim, {weight: 500, max: 900});
          });
          y += 62 + Math.min(2, un.length) * 92 + 6;
          ui.button({id: 'pay', x: 28, y, w: ui.w - 56, h: 84, text: poor ? 'Не хватает денег' : `Оплатить${un.length > 1 ? ` всё (${un.length})` : ''}`, right: money(sum), rightColor: poor ? C.red : C.green, size: 46, accent: true, disabled: poor, hint: 'оплатить взятое со стойки', onPress: () => act(t, 'arms_pay', {}, (r) => `Оплачено ${money(r.price)}. Вещь ваша`)});
          y += 98;
        } else {
          ui.rect(28, y + 12, ui.w - 56, 98, C.panel, 10); ui.text('Возьмите со стойки и осмотрите', 54, y + 54, 42, C.text, {weight: 700}); ui.text('цена появится здесь · не подошло — повесьте обратно', 54, y + 94, 34, C.dim, {weight: 500});
          y += 124;
        }
      }
      // To sell.
      ui.text('Продать своё', 34, y + 46, 42, C.dim, {weight: 700}); ui.rect(340, y + 32, ui.w - 368, 3, C.line);
      if (!items.length) { ui.wrap(s.modules ? 'Сюда берут оружие и модули с вашего верстака. Чем выше качество, тем дороже; каждая следующая такая же дешевле, цена отходит за четверть часа.' : 'Сюда берут оружие. Чем выше качество, тем дороже; каждый следующий такой же ствол дешевле, цена отходит за четверть часа.', 34, y + 108, ui.w - 68, 40, C.dim); return; }
      ui.list('sell', 28, y + 62, ui.w - 56, ui.h - y - 74, items, 118, (it, x, yy, w) => {
        const d = thing(it.id);
        ui.rect(x, yy + 4, w, 110, C.panel, 10);
        ui.text(it.name, x + 26, yy + 48, 42, it.why ? C.dim : C.text, {weight: 700, max: w - 420}); ui.text(it.why ?? [`качество ${Math.round(it.q ?? 500)}`, it.stolen ? 'краденое' : '', say(d)].filter(Boolean).join(' · '), x + 26, yy + 94, 33, it.why ? C.amber : it.stolen ? C.amber : C.dim, {weight: 500, max: w - (it.why ? 60 : 420)});
        if (!it.why) ui.button({id: `sell:${it.id}`, x: x + w - 380, y: yy + 14, w: 364, h: 90, text: 'Продать', right: money(it.price), rightColor: C.green, size: 40, pad: 20, accent: true, hint: `продать за ${money(it.price)}, следующий такой — ${money(it.next)}`, onPress: () => act(t, 'arms_sell', {thing: it.id}, (r) => `Продано за ${money(r.price)}. Следующий такой — ${money(r.next)}`)});
      });
    },
  });
  return {};
}
