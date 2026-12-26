// The bot of the shops (region/shops.mjs, region/shops.rs; ADR 0092): walks to
// every shop of the city and of the main station and buys with its hands. The
// eyes on a thing, E takes it off the shelf, the till on the counter takes the
// money, F eats it; nothing warps but the starts of the debugger.
//
//   city     out of the flat, down by the lift → a bowl of noodles by the well,
//            eaten → «Калибр»: a pistol is taken, put back, taken again and
//            paid for; a rifle onto the back → «Резьба»: a module, put on the
//            suit at the till; a weapon case is sent into one's own store
//   station  from the ship: soup in the canteen «Орбита» → «Затвор»: a battery
//            → «Форсаж»: a ship's module in both hands
//   ring     the noodle shop, the bar, the shop of old things: one thing each
//   theft    a battery is carried over the threshold unpaid: a warning, then a
//            crime of the port, and no longer its goods
//   sell     an own weapon is sold at the till, the next one would be cheaper
//
// Usage: node tools/route-shops.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=city,station,ring,theft,sell]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';
import {leaveHome} from './home-walk.mjs';

/* eslint-disable no-undef */
function installShops() {
  const B = window.__bot, {M, g, R} = B, S = R.shops, H = R.hands, D = R.data.shops;
  const def = (id) => D.shops.find((s) => s.id === id) ?? B.stop(`no shop ${id}`), a = Math.PI / 180;
  Object.assign(B, {
    held: () => H.held(), idle: (max = 9) => B.until(() => !H.busy, max, 'the hands come to rest'),
    shop: (id) => R.st.shops.list.find((x) => x.id === id) ?? B.stop(`the shop ${id} is not near: ${R.st.shops.list.map((x) => x.id)}`),
    owed: () => Object.entries(R.st.shops.unpaid ?? {}).map(([id, u]) => [id, u.name, u.price]),
    /** On foot to where one stands before the shop. */
    come: (id) => { const s = def(id), t = B.goTo(s.stand.at, {run: true, max: 400, margin: 26}); B.look(g.frames[s.place].toSys(s.stand.look)); return {t, at: g.body.pos.map((v) => +v.toFixed(1)), said: M.visorLines()}; },
    /** On foot to `d` metres before a point; where that is narrow, a little nearer or farther. */
    before: (p, n, d, near) => { let e = null; for (const k of [0, -0.15, -0.25, 0.2]) { try { return B.goTo([p[0] + n[0] * (d + k), p[1] + n[1] * (d + k)], {run: false, near}); } catch (x) { e = x; } } throw e; },
    /** Before a place of a shelf, an arm's length from it. */
    front: (id, f, i, far = 0.95) => {
      const x = S.all.find((y) => y.s.id === id), q = x.fixtures.find((y) => y.f.id === f).f, s = q.slots ?? D.layouts[q.layout], [u] = s[i], n = [-Math.sin(q.yaw * a), -Math.cos(q.yaw * a)], r = [n[1], -n[0]], d = q.type === 'tray' || q.type === 'pass' ? null : (q.type === 'rack' ? 0.56 : 0.6) + far - 0.35;
      if (d != null) B.before([q.at[0] + r[0] * u, q.at[2] + r[1] * u], n, d, 0.2);
    },
    /** Where the nearest thing of a kind lies now: [f, i]. */
    where: (id, like) => { const e = R.game.eyeWorld(), far = (q) => { const p = S.pointOf(id, q.f, q.i); return Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]); }, it = B.shop(id).goods.filter((q) => q.kind === like || q.name === like || q.module?.module === like).sort((q, w) => far(q) - far(w))[0]; return it ? [it.f, it.i, it] : B.stop(`no ${like} in ${id}: ${B.shop(id).goods.map((q) => q.name)}`); },
    /** The eyes on a thing of a shelf, E: it comes into the hand. */
    pick: (id, like) => {
      const [f, i, it] = B.where(id, like); B.front(id, f, i);
      const p = S.pointOf(id, f, i), ex = H.store.get(it.id) ?? B.stop(`${it.name} is not drawn`), k = ex.size.indexOf(Math.max(...ex.size)), v = ex.group.position.clone().set(0, 0, 0).setComponent(k, ex.size[k] / 2).applyQuaternion(ex.q);
      for (const c of [0, 0.4, -0.4, 0.8, -0.8]) { B.look([p[0] + v.x * c, p[1] + v.y * c, p[2] + v.z * c]); if (H.focus?.e?.id === it.id) break; }
      const said = M.visorLines(); if (H.focus?.e?.id !== it.id) B.stop(`the eyes are not on ${it.name}: ${JSON.stringify(said)} at ${g.body.pos.map((q) => q.toFixed(2))}`);
      const price = B.shop(id).goods.find((q) => q.id === it.id)?.price; // as the tag says now, not as it was before the walk
      B.key('KeyE'); B.idle();
      if (B.held()?.id !== it.id) B.stop(`${it.name} did not come into the hand: ${JSON.stringify(M.visorLines())} ${JSON.stringify(R.log.at(-1))}`);
      return {name: it.name, price, said, id: it.id, f, i};
    },
    /** Back on its shelf. */
    back: (id, f, i) => { const h = B.held().id; B.look(S.pointOf(id, f, i)); const said = M.visorLines(); B.key('KeyE'); B.idle(); if (B.held() || !B.shop(id).goods.some((q) => q.id === h)) B.stop(`not back: ${JSON.stringify(said)} ${JSON.stringify(R.log.at(-1))}`); return said; },
    /** To the till, the button that pays; `how`: another one of them. */
    pay: (id, how = 'оплатить') => {
      const s = def(id), y = s.till.yaw * a, n = [-Math.sin(y), -Math.cos(y)], w0 = R.wallet(), owed = B.owed().reduce((q, x) => q + x[2], 0);
      if (s.kind !== 'food') B.before([s.till.at[0], s.till.at[2]], n, 0.95, 0.25);
      const button = B.button(`till:${id}`, how); B.wait(0.3);
      return {button, owed, paid: w0 - R.wallet(), left: B.owed().length, note: R.screens.byId[`till:${id}`].note?.text};
    },
    use: (s = 7) => { const n = R.log.length, id = B.held().id; B.key('KeyF', 3.4); B.idle(s); return {log: R.log.slice(n).filter((x) => x.kind === 'thing_use').map((x) => [x.ok, x.reason]), left: B.held()?.id === id ? B.held().data.ml ?? B.held().kind : null}; },
    count: (id) => B.shop(id).goods.length,
    money: () => ({wallet: R.wallet(), sum: JSON.parse(M.core.state()).money_sum}),
  });
}
/* eslint-enable no-undef */

await runBot('route-shops', async ({opt, log, check, shot, ev}) => {
  const only = typeof opt.only === 'string' ? opt.only.split(',') : null, part = (n) => !only || only.includes(n);
  await ev(installStory);
  await ev(installShops);
  const sellers = await ev(() => { const {R} = __bot; return R.data.shops.shops.map((s) => [s.id, (R.folk.find(`${s.place}/seller_${s.id}`) ?? [...R.folk.all.values()].find((r) => r.place === s.place && s.seller.old && Math.hypot(r.p.x - s.seller.old[0], r.p.z - s.seller.old[1]) < 0.3))?.key ?? null]); });
  check('каждый продавец — человек места: его можно ранить, он падает', sellers.every((x) => x[1]), sellers);
  const setup = (stage) => ev((s) => { __bot.R.act('debug_setup', {scenario: 'shops', stage: s}); __bot.g.toast = null; }, stage);
  /** Come, take, pay; what the shop had and has. */
  const buy = async (id, like, file) => {
    const r = await ev(([s, l]) => { const B = __bot, n = B.count(s), p = B.pick(s, l); return {n, ...p}; }, [id, like]);
    if (file) await shot(`${file}-hand`);
    const q = await ev((s) => __bot.pay(s), id), n = await ev((s) => __bot.count(s), id);
    if (file) await shot(`${file}-paid`);
    // The price moves with the port's store until the hand is on the thing.
    check(`${id}: ${r.name} взято, оплачено, полка пустеет`, q.paid > 0 && q.paid === q.owed && Math.abs(q.owed - r.price) <= 1 + r.price * 0.03 && q.left === 0 && n === r.n - 1, {...r, ...q, now: n});
    return {...r, ...q};
  };

  if (part('city')) {
    // ---- out of the flat with real steps
    const fail = (what, why) => { throw new Error(`${what}: ${why}`); };
    await ev(() => { __bot.jump('city-home-wake'); });
    const walk = async (name, pts, o) => { const s = await ev(([p, q]) => { __mvp.autopilot.walk(p, {tol: 0.2, ...q}); const r = __mvp.runTask(90); return {failed: r.status?.failed ?? null, done: __mvp.autopilot.done}; }, [pts, o ?? {}]); if (s.failed || !s.done) fail(name, JSON.stringify(s)); };
    const until = async (name, expr, max) => { const r = await ev(([e, m]) => __mvp.runUntil(e, m), [expr, max]); if (!r.ok) fail(name, `not in ${max} s`); };
    await leaveHome({ev, walk, until, log, fail});
    await setup('city_food');
    const food = await ev(() => __bot.come('city_food')); log('у «Лапши у колодца»', food); await shot('city-food');
    await buy('city_food', 'noodles', 'city-food');
    const meal = await ev(() => __bot.use(9)); await shot('city-meal');
    check('лапша съедена', meal.log.some((x) => x[0]) && meal.left === null, meal);
    const cup = await buy('city_food', 'takecup'), sip = await ev(() => { const B = __bot; B.M.advance(0.1); B.person().water; return B.use(12); });
    check('чай выпит глотками, чашка осталась', cup.paid > 0 && sip.log.filter((x) => x[0]).length >= 1, sip);
    await ev(() => { const B = __bot; if (B.held()) { B.key('KeyG'); B.idle(); } });

    const arms = await ev(() => __bot.come('city_arms')); log('у «Калибра»', arms); await shot('city-arms');
    const look = await ev(() => { const B = __bot, w = B.R.wallet(), p = B.pick('city_arms', 'pistol'), said = B.back('city_arms', p.f, p.i); return {...p, back: said, paid: w - B.R.wallet(), owed: B.owed().length}; });
    check('пистолет взят, осмотрен, положен обратно без денег', look.paid === 0 && look.owed === 0 && /обратно/.test(look.back?.[0] ?? ''), look);
    await buy('city_arms', 'pistol', 'city-pistol');
    await ev(() => { const B = __bot; B.key('KeyG'); B.idle(); });
    const long = await buy('city_arms', 'carbine', 'city-carbine');
    const worn = await ev(() => { const B = __bot; if (B.held()) { B.key('KeyG'); B.idle(); } const p = B.person(); return {sling: p.sling?.kind ?? null, sling2: p.sling2?.kind ?? null, hip: p.hip?.kind ?? null}; });
    check('длинное село на спину', [worn.sling, worn.sling2].includes('carbine'), {long: long.name, ...worn});

    const sent = await ev(() => { const B = __bot, p = B.pick('city_arms', 'guncase'), q = B.pay('city_arms', 'отправить'); return {...p, ...q, hand: B.held()?.kind ?? null}; });
    check('оружейный кейс оплачен и отправлен в своё хранилище', sent.paid === sent.owed && sent.paid > 0 && sent.left === 0 && !sent.hand && /хранилище/.test(sent.note ?? ''), sent);

    const mods = await ev(() => __bot.come('city_modules')); log('у «Резьбы»', mods); await shot('city-modules');
    await setup('city_modules');
    await buy('city_modules', 'air_block', 'city-module');
    const fit = await ev(() => { const B = __bot, said = B.button('till:city_modules', 'поставить на скафандр'); B.wait(0.4); return {said, hand: B.held()?.kind ?? null, fitted: (B.R.st.forge?.fitted ?? []).map((x) => x.name), note: B.R.screens.byId['till:city_modules'].note?.text}; });
    check('модуль встал на скафандр у кассы', fit.fitted.includes('Дыхательный блок') && !fit.hand, fit);
    await shot('city-fit');
  }

  if (part('station')) {
    await ev(() => { __bot.jump('shop-station-food'); });
    await ev(() => { __bot.jump('station-pad-1'); }); await setup('station_food');
    const food = await ev(() => __bot.come('station_food')); log('в столовой «Орбита»', food); await shot('station-food');
    await buy('station_food', 'noodles');
    const meal = await ev(() => __bot.use(9)); check('суп съеден', meal.log.some((x) => x[0]) && meal.left === null, meal);
    const arms = await ev(() => __bot.come('station_arms')); log('у «Затвора»', arms); await shot('station-arms');
    await buy('station_arms', 'battery', 'station-battery');
    await ev(() => { const B = __bot; if (B.held()) { B.key('KeyG'); B.idle(); } });
    const mods = await ev(() => __bot.come('station_modules')); log('у «Форсажа»', mods); await shot('station-modules');
    await setup('station_modules');
    const m = await buy('station_modules', 'radiator', 'station-module');
    const two = await ev(() => ({two: __bot.R.hands.rig.two, hands: __bot.person().hands?.name ?? null}));
    check('модуль корабля в обеих руках', two.two && two.hands === m.name, two);
  }

  if (part('ring')) {
    for (const [id, stage, like] of [['shop-ring-noodle', 'ring_noodle', 'noodles'], ['shop-ring-bar', 'ring_bar', 'Кружка кваса'], ['shop-ring-old', 'ring_old', 'multitool']]) {
      await ev((j) => { __bot.jump(j); __bot.wait(0.6); }, id); await shot(id);
      const r = await buy(stage, like, id);
      if (like !== 'multitool') { const u = await ev(() => __bot.use(12)); check(`${stage}: ${r.name} — в дело`, u.log.some((x) => x[0]), u); }
    }
  }

  if (part('theft')) {
    const t = await ev(() => {
      const B = __bot; B.jump('shop-station-arms'); B.wait(0.8);
      const p = B.pick('station_arms', 'battery'), n = B.count('station_arms'), w = B.R.wallet(), crimes = (B.R.st.law?.records ?? B.R.st.law?.crimes ?? []).length;
      // Out along the front at a run: the line must come while one can still stop.
      B.goTo([-20.4, -68.3], {near: 0.2, run: false}); B.look(B.g.frames.station.toSys([-8, 1.5, -68.3]));
      const s = {warn: null, over: null, said: null}; B.M.input({KeyW: true, ShiftLeft: true});
      for (let i = 0; i < 60 && s.over == null; i++) { B.M.advance(0.05); const l = B.M.visorLines(); if (s.warn == null && /Не оплачено/.test(l?.[0] ?? '')) { s.warn = B.g.t; s.said = l; } if (!B.owed().length) s.over = B.g.t; }
      B.M.input({KeyW: false, ShiftLeft: false}); B.wait(B.R.data.shops.back_s + 1);
      return {...p, warn: s.said, ahead: s.over - s.warn, at: B.g.body.pos.map((v) => +v.toFixed(1)), owed: B.owed().length, paid: w - B.R.wallet(), n: [n, B.count('station_arms')], toast: B.g.toast, crimes: [crimes, (B.R.st.law?.records ?? B.R.st.law?.crimes ?? []).length], stolen: B.held()?.data.stolen ?? null, law: JSON.stringify(B.R.st.law ?? {}).slice(0, 260)};
    });
    check('на бегу к выходу видно, сколько не оплачено, и ещё можно остановиться', !!t.warn && t.ahead > 0.4, t);
    check('вынесенное без оплаты — краденое, долга уже нет', t.owed === 0 && t.paid === 0 && !!t.stolen, t);
  }

  if (part('sell')) {
    const s = await ev(() => {
      const B = __bot; B.jump('shop-sell'); B.wait(0.6); const w = B.R.wallet(), h = B.held()?.kind ?? null, d = B.R.data.shops.shops[0].till;
      B.goTo([d.at[0] - 0.95, d.at[2]], {near: 0.25, run: false}); B.wait(0.4);
      const item = B.shop('city_arms').sell?.find((x) => x.price), said = B.button('till:city_arms', 'продать'); B.wait(0.4);
      return {h, item, said, got: B.R.wallet() - w, hand: B.held()?.kind ?? null, note: B.R.screens.byId['till:city_arms'].note?.text};
    });
    await shot('city-sell');
    check('своё продано за цену на кнопке, следующее дешевле', s.got === s.item?.price && s.item.next < s.item.price, s);
  }
  const m = await ev(() => __bot.money());
  check('деньги сходятся', m.sum === 0, m);
});
