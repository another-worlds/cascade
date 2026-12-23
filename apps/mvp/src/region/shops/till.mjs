// The till of a shop: a screen on its counter. What was taken off the shelves
// is paid for here, a suit's module is put on here, weapons and modules of the
// player's own are sold here. Two sizes: a wide one with a seller's list, and a
// small one beside the food. The core counts (region/shops.rs); this shows and
// asks, like every terminal of the page (region/screens.mjs).
import * as THREE from 'three';
import {createPanel} from '../../ui/panel.mjs';
import {effectOf, numbersOf} from '../forge/screen.mjs';
import {Kit} from '../forge/kit.mjs';
import {D2R} from '../../game/math.mjs';
import {money} from './words.mjs';

const num = (v, d = 0) => (+v).toFixed(d).replace('.', ',');
/** The port's store that fills the shelves, in a buyer's words. */
const STORE = {parts: 'запчасти', modules: 'модули', cells: 'батареи', food: 'еда', meds: 'лекарства', alloy: 'сплав'};
const NONE = {arms: ['Возьмите с полки в руки', 'осмотрите, приложитесь · цена и оплата будут здесь'], modules: ['Возьмите модуль в руки', 'что он меняет, написано над ним · платить здесь'], food: ['Берите с подноса', 'и платите здесь']};

/** The body of a till into `k` and its screen as a terminal of the place. */
export function buildTill(R, shop, k, st, group) {
  const small = shop.kind === 'food', W = shop.till.w ?? (small ? 0.30 : 0.72), H = W * (small ? 0.65 : 0.625), lean = small ? 0.5 : 0.34, yc = small ? H * 0.5 + 0.075 : H * 0.5 + 0.12;
  const own = new Kit(), M = new THREE.Matrix4().makeRotationY(shop.till.yaw * D2R + Math.PI).setPosition(...shop.till.at), L = new THREE.Matrix4().makeRotationX(-lean).setPosition(0, yc, 0);
  // A foot, a neck, the body behind the glass.
  const foot = small ? [0.085, 0.07] : [0.2, 0.12];
  own.box([-foot[0], 0, -foot[1] - 0.02], [foot[0], 0.014, foot[1]], st.line, 0.005);
  own.box([-0.024, 0.008, -0.052], [0.024, yc, -0.026], st.steel, 0.006);
  const body = new Kit(), b = small ? 0.012 : 0.026;
  body.box([-W / 2 - b, -H / 2 - b, -0.03], [W / 2 + b, H / 2 + b, -0.001], st.line, 0.008);
  body.box([-W / 2 - b, -H / 2 - b, -0.008], [W / 2 + b, -H / 2 - b + 0.006, 0.0045], st.trim, 0.002);
  if (!small) { body.box([W / 2 - 0.16, -H / 2 - b - 0.07, -0.022], [W / 2 - 0.02, -H / 2 - b + 0.004, 0.0], st.low, 0.006); body.box([W / 2 - 0.145, -H / 2 - b - 0.054, 0.0], [W / 2 - 0.035, -H / 2 - b - 0.05, 0.003], st.lamp, 0.001); }
  for (const g of body.list) g.applyMatrix4(L);
  own.take(body);
  for (const g of own.list) g.applyMatrix4(M);
  k.take(own);

  const [pw, ph] = small ? [640, 416] : [1280, 800], panel = createPanel({w: pw, h: ph});
  panel.sleep();
  const tex = new THREE.CanvasTexture(panel.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}));
  const T = new THREE.Matrix4().multiplyMatrices(M, L).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.0035)), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
  T.decompose(mesh.position, mesh.quaternion, mesh.scale); T.extractBasis(x, y, z);
  mesh.visible = false; mesh.name = `shop-till-${shop.id}`;
  panel.onto(mesh, tex);
  group.add(mesh);
  const c = mesh.position.toArray(), t = {id: `till:${shop.id}`, kind: small ? 'shop-cash' : 'shop-till', name: `Касса «${shop.name}»`, place: shop.place, pos: c, center: c, n: z.toArray(), xa: x.toArray(), ya: y.toArray(), size: [W, H], panel, tex, mesh, st: {}, clock: 0, note: null, awake: false, shop};
  R.screens.list.push(t); R.screens.byId[t.id] = t;
  return t;
}

/** Both kinds of page, once. */
export function tillPages(R) {
  const F = R.data.forge, live = (s) => R.st.shops?.list?.find((x) => x.id === s.id) ?? null;
  const unpaid = (s) => Object.entries(R.st.shops?.unpaid ?? {}).filter(([, u]) => u.shop === s.id);
  const mine = () => { const p = R.st.person ?? {}; return [p.hand, p.hands, p.sling, p.sling2, p.hip, ...(p.belt ?? []), ...(p.back?.items ?? [])].filter(Boolean); };
  const act = (t, kind, extra, ok, s = 5) => {
    const r = R.act(kind, extra, R.frameOf(t.place).toSys(t.pos), 2.7, {quiet: true});
    if (r.ok) { R.screens.note(t, ok(r), true, s); t.clock = 0; }
    return r;
  };
  /** What a thing is, in one line. */
  function say(d) {
    if (!d) return '';
    if (F.weapons[d.kind]) { const n = numbersOf(F, d.kind, d.module?.parts ?? null); return `${num(n.range)} м · урон ${n.pellets > 1 ? `${num(n.pellets)}×` : ''}${num(Math.max(n.damage, n.charge_dmg))} · качество ${Math.round(d.quality ?? 500)}`; }
    if (d.module?.type === 'module') return effectOf(F, d.module, 1);
    return '';
  }
  const pay = (t, s, to = null) => () => act(t, 'shop_pay', to ? {shop: s.id, send: true} : {shop: s.id}, (r) => (s.kind === 'food' ? `Оплачено ${money(r.price)}. Приятного!` : to ? `Оплачено ${money(r.price)} · уже в вашем хранилище, люк: ${to}` : `Оплачено ${money(r.price)}. Вещь ваша`), to ? 8 : 5);
  /** The name of the nearest hatch of the person's own store at the place of a shop (region/stores.mjs); undefined: none. */
  const hatchOf = (s) => { const d = (h) => Math.hypot(...h.pos.map((v, i) => v - s.till.at[i])); return (R.data.store?.hatches ?? []).filter((h) => h.place === s.place).sort((a, b) => d(a) - d(b))[0]?.name; };
  /** The line of the port's store: why the price is what it is, why a shelf is empty. */
  function store(S) {
    const q = S.store; if (!q) return '';
    const p = Math.round(100 * q.n / Math.max(1, q.cap)), d = Math.round((q.k - 1) * 100);
    return `Склад порта: ${STORE[q.good] ?? q.good} ${p} %${d ? ` · цены ${d > 0 ? `выше на ${d}` : `ниже на ${-d}`} %` : ''}`;
  }

  R.screen('shop-till', {
    reach: 2.6,
    title: (t) => `«${t.shop.name}»`,
    build(ui, t) {
      const C = ui.COL, s = t.shop, S = live(s);
      if (!S) { ui.text('Связи нет', 34, 200, 46, C.dim); return; }
      if (S.shut) { ui.text('Вам не продают', 34, 200, 60, C.amber, {weight: 700}); ui.wrap(S.shut[0].toUpperCase() + S.shut.slice(1), 34, 290, ui.w - 68, 46, C.text); return; }
      if (S.alone) { ui.text('За прилавком никого', 34, 200, 60, C.amber, {weight: 700}); ui.wrap('Касса заперта, пока не придёт другой продавец.', 34, 290, ui.w - 68, 46, C.text); return; }
      const un = unpaid(s), sell = S.sell ?? [], list = mine();
      let y = 114;
      if (un.length) {
        const sum = un.reduce((a, [, u]) => a + u.price, 0), poor = R.wallet() < sum;
        un.slice(0, 3).forEach(([id, u]) => {
          ui.rect(28, y, ui.w - 56, 86, C.panel2, 10); ui.text(u.name, 54, y + 40, 42, C.text, {weight: 700, max: 850}); ui.text(money(u.price), ui.w - 54, y + 57, 50, poor ? C.red : C.text, {align: 'right', weight: 700});
          ui.text(say(list.find((x) => x.id === id)) || 'в руках · ещё не оплачено', 54, y + 75, 32, C.dim, {weight: 500, max: 860}); y += 92;
        });
        const to = hatchOf(s), pw = to ? 680 : ui.w - 56;
        if (to) ui.button({id: 'send', x: 40 + pw, y: y + 2, w: ui.w - 68 - pw, h: 96, text: 'И в хранилище', sub: `ближний люк: ${to}`, size: 42, disabled: poor, hint: `оплатить ${money(sum)} и отправить в своё хранилище`, onPress: pay(t, s, to)});
        ui.button({id: 'pay', x: 28, y: y + 2, w: pw, h: 96, text: poor ? 'Не хватает денег' : `Оплатить${un.length > 1 ? ` всё (${un.length})` : ''}`, right: money(sum), rightColor: poor ? C.red : C.green, size: 52, accent: true, disabled: poor, hint: `оплатить ${money(sum)}`, onPress: pay(t, s)});
        y += 112;
      } else {
        const [a, b] = NONE[s.kind];
        ui.rect(28, y, ui.w - 56, 112, C.panel, 10); ui.text(a, 54, y + 50, 46, C.text, {weight: 700}); ui.text(b, 54, y + 94, 35, C.dim, {weight: 500, max: ui.w - 116});
        y += 126;
      }
      // A suit's module that was paid for goes on at once.
      const suit = list.find((d) => d.module?.type === 'module' && F.modules[d.module.module]?.target === 'suit' && !un.some(([id]) => id === d.id));
      if (suit) { ui.button({id: 'fit', x: 28, y, w: ui.w - 56, h: 100, text: `Поставить на скафандр: ${suit.name}`, sub: effectOf(F, suit.module, 1), size: 42, accent: true, hint: 'поставить на скафандр', onPress: () => { const r = act(t, 'forge_fit', {thing: suit.id}, () => `Стоит: ${effectOf(F, suit.module, 1)}`, 6); if (r.ok) R.sfx('forgeSeat', {gain: 0.6}); return r; }}); y += 112; }
      const other = !suit && list.find((d) => d.module?.type === 'module' && F.modules[d.module.module] && !un.some(([id]) => id === d.id));
      if (other && s.kind === 'modules') { const tg = F.modules[other.module.module].target; ui.rect(28, y, ui.w - 56, 60, C.panel, 10); ui.text(`${other.name}: ${tg === 'car' ? 'поднесите к борту машины и держите E' : 'несите к сервисному люку у трапа корабля'}`, 54, y + 42, 34, C.text, {weight: 600, max: ui.w - 112}); y += 72; }
      // The player's own.
      const foot = store(S);
      if (s.buys?.length) {
        ui.text('Продать своё', 34, y + 44, 42, C.dim, {weight: 700}); ui.rect(340, y + 30, ui.w - 368, 3, C.line);
        if (!sell.length) ui.wrap(s.id === 'ring_old' ? 'Берём оружие, инструмент, модули, рюкзаки и ящики. Чем выше качество, тем дороже; каждая следующая такая же вещь дешевле.' : s.kind === 'arms' ? 'Берём оружие и инструмент. Чем выше качество, тем дороже; каждый следующий такой же дешевле, цена отходит со временем.' : 'Берём модули с верстака. Чем выше качество, тем дороже; каждый следующий такой же дешевле, цена отходит со временем.', 34, y + 106, ui.w - 68, 38, C.dim, {lines: 3});
        else ui.list('sell', 28, y + 58, ui.w - 56, ui.h - y - 58 - (foot ? 62 : 10), sell, 108, (it, x, yy, w) => {
          const d = list.find((q) => q.id === it.id);
          ui.rect(x, yy + 3, w, 102, C.panel, 10);
          ui.text(it.name, x + 26, yy + 46, 42, it.why ? C.dim : C.text, {weight: 700, max: w - 420}); ui.text(it.why ?? say(d), x + 26, yy + 88, 33, it.why ? C.amber : C.dim, {weight: 500, max: w - (it.why ? 60 : 420)});
          if (!it.why) ui.button({id: `sell:${it.id}`, x: x + w - 380, y: yy + 11, w: 364, h: 86, text: 'Продать', right: money(it.price), rightColor: C.green, size: 40, pad: 20, accent: true, hint: `продать за ${money(it.price)}, следующий такой — ${money(it.next)}`, onPress: () => act(t, 'shop_sell', {shop: s.id, thing: it.id}, (r) => `Продано за ${money(r.price)}. Следующий такой — ${money(r.next)}`)});
        });
      }
      if (foot) { ui.rect(0, ui.h - 52, ui.w, 52, '#0c181d'); ui.text(foot, 34, ui.h - 16, 33, C.dim, {weight: 600, max: ui.w - 68}); }
    },
  });

  R.screen('shop-cash', {
    reach: 2.6, bare: true,
    build(ui, t) {
      const C = ui.COL, s = t.shop, S = live(s), un = unpaid(s), sum = un.reduce((a, [, u]) => a + u.price, 0), poor = R.wallet() < sum, w = ui.w, h = ui.h, said = t.note && R.g.t < t.note.until ? t.note : null;
      ui.rect(0, 0, w, 74, '#10303c'); ui.rect(0, 74, w, 5, C.orange); ui.text(s.name, 24, 54, 46, C.text, {weight: 700, max: w - 48, min: 34});
      if (said) { ui.wrap(said.text, 24, 160, w - 48, 58, said.ok ? C.green : C.amber, {weight: 700, lines: 3}); return; }
      if (!S) { ui.text('Связи нет', 24, 200, 60, C.dim); return; }
      if (S.shut) { ui.text('Вам не продают', 24, 160, 60, C.amber, {weight: 700}); ui.wrap(S.shut, 24, 230, w - 48, 44, C.text, {lines: 3}); return; }
      if (S.alone) { ui.text('Никого нет', 24, 160, 60, C.amber, {weight: 700}); ui.wrap('Касса заперта', 24, 230, w - 48, 44, C.text, {lines: 3}); return; }
      if (!un.length) {
        const [a, b] = NONE.food; ui.text(a, 24, 168, 62, C.text, {weight: 700, max: w - 48, min: 44}); ui.text(b, 24, 236, 54, C.dim, {weight: 600});
        ui.text('В кошельке', 24, 340, 44, C.dim, {weight: 600}); ui.text(money(R.wallet()), w - 24, 340, 58, C.green, {weight: 700, align: 'right'}); return;
      }
      ui.text(un.length > 1 ? `Взято: ${un.length}` : un[0][1].name, 24, 140, 54, C.text, {weight: 700, max: w - 48, min: 40});
      ui.text(money(sum), 24, 248, 104, poor ? C.red : C.green, {weight: 800, max: w - 48});
      ui.button({id: 'pay', x: 16, y: h - 126, w: w - 32, h: 110, text: poor ? 'Не хватает денег' : 'Оплатить', size: 62, align: 'center', accent: true, disabled: poor, hint: `оплатить ${money(sum)}`, onPress: pay(t, s)});
    },
  });
  return {live, unpaid, say, mine};
}
