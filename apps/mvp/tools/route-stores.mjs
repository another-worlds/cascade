// The bot of the person's own stores (region/stores.mjs, region/store.rs, ADR 0089):
// everything by the body — the eyes on the hatch, on the screen, E.
//
//   «Перевал»: a flask from the belt into the hatch → the door shuts, the vault
//   has it → its card, one press → it comes by the belt, the hand takes it →
//   two things asked for at once come one after another → from the screen
//   straight out of the pack → the post takes the flask to «Купол» for whole
//   credits → the town: the flask lies in the store there, comes up, the hand
//   takes it → the city: in at one hatch, out at another; the multitool and the
//   carbine go in as well, their keys find nothing then
//
// Usage: node tools/route-stores.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=hub,city]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';

/* eslint-disable no-undef */
/** In the page: the words of this bot. */
function installStores() {
  const B = window.__bot, {M, G, g, R} = B, H = R.hands, S = R.stores;
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  Object.assign(B, {
    H, S,
    held: () => H.held()?.data ?? null,
    idle: (max = 6) => B.until(() => !H.busy, max, 'the hands come to rest'),
    hatch: (id) => S.byId(id) ?? B.stop(`no hatch ${id}`),
    gate: (id) => S.gate(B.hatch(id)),
    here: (store) => (R.st.store.items?.[store] ?? []).map((t) => t.id),
    /** Every thing is somewhere once: in how many places the page finds it. */
    count: (id) => {
      const p = R.st.person, st = R.st.store, all = [p.hand, p.hands, p.sling, p.sling2, p.hip, p.back, ...(p.belt ?? []), ...(p.back?.items ?? []), ...(p.world ?? []), ...Object.values(st.items ?? {}).flat(), ...Object.values(st.inside ?? {}).flat(), ...st.way.flatMap((w) => w.things)];
      return all.filter((t) => t?.id === id).length;
    },
    /** The body before a hatch, on foot. */
    before: (id) => { const h = B.hatch(id), d = h.F ?? 0; void d; const f = [h.pos[0] + h.n[0] * 1.46, h.pos[2] + h.n[2] * 1.46]; const s = B.goTo(f, {near: 0.3}); B.look(h.mouth()); return s; },
    /** The eyes on the opening, E: what the hand holds lies on the rollers and goes away. */
    putIn: (id) => {
      const h = B.hatch(id), t = B.held() ?? B.stop('nothing in the hand');
      B.look(h.mouth()); B.until(() => h.door > 0.9, 4, 'the door is open'); const said = M.visorLines();
      B.key('KeyE'); B.idle();
      const g0 = B.gate(id); if (B.held()?.id === t.id) B.stop(`it stayed in the hand: ${JSON.stringify(said)}`);
      const drawn = h.moving === t.id && H.store.get(t.id)?.group.parent === h.G.bed;
      const shut = B.until(() => h.door < 0.05, 2, 'the door shuts'); B.until(() => !B.gate(id).moves, 4, 'the belt takes it');
      B.wait(0.1);
      return {id: t.id, said, moves: !!g0.moves && !g0.moves.out, drawn, shut, left: !H.store.get(t.id)};
    },
    /** A press on the screen: a tab, a card, a button (by the words of the visor). */
    press: (id, text) => { const l = R.screens.byId[id]; for (let i = 0; i < 14; i++) { const k = R.screens.buttons(id).find((x) => x.includes(text)); if (k) return B.button(id, text); B.look(R.screens.pointAt(id, 640, 430)); M.wheel(1); B.wait(0.1); } void l; return B.stop(`no «${text}» on ${id}: ${R.screens.buttons(id)}`); },
    /** The eyes on what lies in the hatch, E: into the hand. */
    take: (id) => {
      const q = B.gate(id).lies ?? B.stop('nothing lies there'), h = B.hatch(id);
      B.until(() => h.door > 0.9, 3, 'the door is open'); const e = H.store.get(q) ?? B.stop('it is not drawn');
      B.look(e.mid ?? e.sys); const said = M.visorLines(); B.key('KeyE'); B.idle();
      return {id: q, said, held: B.held()?.id ?? null};
    },
    ready: (id, thing, max = 30) => B.until(() => B.gate(id).lies === thing, max, `${thing} in the hatch ${id}`),
    d: (id) => +far(G.eyeWorld(), B.hatch(id).mouth()).toFixed(2),
    money: () => R.wallet(), g,
  });
}

await runBot('route-stores', async ({page, opt, log, check, shot, ev}) => {
  await page.evaluate(installStory);
  await page.evaluate(installStores);
  const only = opt.only ? new Set(String(opt.only).split(',')) : null, part = (id) => !only || only.has(id);

  if (part('hub')) {
    const a = await ev(() => {
      const B = __bot; B.jump('store_hub_store'); B.wait(0.8);
      const H = 'hub_store', n = B.here('hub').length, words = B.R.screens.buttons(H);
      return {n, words: words.length, d: B.d(H), used: B.R.st.store.n.hub};
    });
    log('the hatch of «Перевал»', a);
    check('a dozen things lie in the store and are on its screen', a.n >= 12 && a.words >= 12 && a.d < 2.4, a);
    await shot('screen');

    const put = await ev(() => {
      const B = __bot, H = 'hub_store'; B.key('Digit3'); B.idle();
      const t = B.held(), n = B.here('hub').length, r = B.putIn(H);
      return {...r, kind: t.kind, more: B.here('hub').length - n, count: B.count(t.id), belt: B.R.st.person.belt.some((x) => x?.id === t.id)};
    });
    check('the flask goes from the hand into the hatch and to the vault', put.more === 1 && put.count === 1 && put.moves && put.drawn && put.left && !put.belt, put);
    await shot('put');

    const got = await ev((id) => {
      const B = __bot, H = 'hub_store', name = B.R.st.store.items.hub.find((t) => t.id === id).name;
      B.press(H, `выдать: ${name}`); const s = B.gate(H).queue[0]?.s ?? null, t = B.ready(H, id);
      return {name, s, t, ...B.take(H), count: B.count(id), n: B.here('hub').includes(id)};
    }, put.id);
    check('asked for at the screen it comes by the belt, the hand takes it', got.held === put.id && got.count === 1 && !got.n && got.t > 1 && got.t < 12, got);

    const two = await ev(() => {
      const B = __bot, H = 'hub_store'; B.key('KeyG'); B.idle(); // the flask back to the belt
      const l = B.R.st.store.items.hub.filter((t) => ['medpen', 'tester', 'wrench'].includes(t.kind)), [a, b] = [l.find((t) => t.kind === 'tester'), l.find((t) => t.kind === 'wrench')];
      B.press(H, `выдать: ${a.name}`); B.press(H, `выдать: ${b.name}`);
      const q = B.gate(H).queue.length + (B.gate(H).moves ? 1 : 0), out = [];
      B.ready(H, a.id); out.push(B.take(H).held === a.id); B.key('KeyG'); B.idle();
      B.ready(H, b.id); out.push(B.take(H).held === b.id);
      const said = B.M.visorLines(); B.key('KeyG'); B.idle();
      return {q, out, a: a.id, b: b.id, said};
    });
    check('two things asked for at once come one after another', two.q === 2 && two.out.every(Boolean), two);

    const pack = await ev(() => {
      const B = __bot, H = 'hub_store', p = B.R.st.person, t = p.back.items[0] ?? p.belt.find(Boolean);
      const from = p.back.items.length ? 'pack' : 'belt';
      B.press(H, 'При себе'); B.wait(0.2); B.press(H, `сдать: ${t.name}`); B.idle(8); B.until(() => !B.gate(H).moves, 4, 'the belt');
      return {from, kind: t.kind, there: B.here('hub').includes(t.id), count: B.count(t.id), hand: B.held()?.kind ?? null};
    });
    check('from the screen a thing goes out of the pack by the hand into the hatch', pack.there && pack.count === 1 && !pack.hand, pack);
    await shot('on-me');

    const sent = await ev((id) => {
      const B = __bot, H = 'hub_store';
      if (!B.here('hub').includes(id)) { const n = B.R.st.person.belt.findIndex((t) => t?.id === id); if (n < 0) B.stop('the flask is not on the belt'); B.key(`Digit${n + 3}`); B.idle(); B.putIn(H); }
      const t = B.R.st.store.items.hub.find((x) => x.id === id), money = B.money(); B.R.stores.byId(H).t.st.tab = 'here';
      B.press(H, `отправить: ${t.name}`); B.wait(0.2);
      return {name: t.name, money, words: B.R.screens.buttons(H)};
    }, put.id);
    await shot('where-to');
    const way = await ev((id) => {
      const B = __bot, H = 'hub_store', m0 = B.money();
      const word = B.press(H, '«Купол»'); B.wait(0.2);
      const w = B.R.st.store.way.find((p) => p.things.some((t) => t.id === id));
      B.press(H, 'В пути'); B.wait(0.3);
      return {word, paid: m0 - B.money(), way: w ?? null, count: B.count(id), n: B.R.st.store.n.hub};
    }, put.id);
    check('it is on its way to «Купол» for whole credits', way.way?.to === 'settlement' && way.paid === way.way.credits && Number.isInteger(way.paid) && way.paid > 0 && way.way.s > 5 && way.count === 1, way);
    await shot('on-the-way');
    const there = await ev((id) => {
      const B = __bot, t = B.until(() => !B.R.st.store.way.some((p) => p.things.some((x) => x.id === id)), 420, 'the post');
      return {t, said: B.M.visorLines(), in: B.here('settlement').includes(id)};
    }, put.id);
    check('the post is there in the time it told', there.t <= way.way.s + 5 && there.in, {...there, told: way.way.s});

    // Not a part of its own: the flask that lies in the town is the one sent from here.
    {
      const town = await ev((id) => {
        const B = __bot, H = 'settlement_hall'; B.jump('settlement-hab'); B.wait(0.5);
        const s = B.before(H); B.wait(0.4);
        const name = B.R.st.store.items.settlement.find((t) => t.id === id)?.name ?? B.stop(`the flask is not in the town: ${JSON.stringify(B.R.st.store.n)}`);
        return {s, name, n: B.R.st.store.n.settlement, d: B.d(H)};
      }, put.id);
      log('on foot to the hatch of the town', town);
      await shot('town');
      const g2 = await ev(([id, name]) => {
        const B = __bot, H = 'settlement_hall';
        const l = B.R.screens.buttons(H).filter((x) => x.includes(`выдать: ${name}`));
        B.press(H, `выдать: ${name}`); B.until(() => B.gate(H).lies, 30, 'something in the hatch');
        const r = B.take(H);
        return {same: l.length, ...r, kind: B.held()?.kind};
      }, [put.id, town.name]);
      check('in the town it comes up from the vault into the hand', g2.held && g2.kind === put.kind, g2);
    }
  }

  if (part('city')) {
    const c = await ev(() => {
      const B = __bot; B.jump('store_city_home'); B.wait(0.5); B.key('Digit3'); B.idle();
      const t = B.held() ?? B.stop('no flask'), r = B.putIn('city_home');
      return {id: t.id, name: t.name, r};
    });
    await shot('city-home');
    const tools = await ev(() => {
      const B = __bot, out = {};
      for (const [key, kind] of [['Digit1', 'multitool'], ['Digit2', 'carbine']]) {
        B.key(key); B.idle(); B.wait(0.5);
        const t = B.held(), up = B.R.W.tool; if (t?.kind !== kind) B.stop(`${key} gave ${t?.kind}`);
        const r = B.putIn('city_home'); B.key(key); B.idle(); B.wait(0.3);
        out[kind] = {up, there: B.here('city').includes(t.id), count: B.count(t.id), tool: B.R.W.tool, hand: B.held()?.kind ?? null, said: r.said};
      }
      return out;
    });
    check('the multitool and the carbine go into a store like any thing, after that keys 1 and 2 find nothing', Object.values(tools).every((t) => t.up && t.there && t.count === 1 && !t.tool && !t.hand), tools);
    const d = await ev(({id, name}) => {
      const B = __bot, H = 'city_port'; B.jump('city-hangar-1-pad'); B.wait(0.5);
      const s = B.before(H); B.wait(0.4);
      B.press(H, `выдать: ${name}`); B.until(() => B.gate(H).lies, 30, 'something in the hatch');
      const r = B.take(H);
      return {s, ...r, kind: B.held()?.kind, count: B.count(id)};
    }, c);
    check('in the city: in at the dwelling, out at the hangar', !!d.held && d.count === 1, {c, d});
    await shot('city-port');
  }

  const eyes = await ev(() => ({w2: __bot.g.checks.world2Body}));
  check('the eyes never jumped (WORLD-2)', eyes.w2 === 0, eyes);
});
