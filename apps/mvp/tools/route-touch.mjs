// The bot of touch (region/daily*.mjs, region/lean.mjs, region/rest.mjs,
// region/daily.rs): the everyday things of the district by the body — the
// eyes on a thing, E, F, G — and nothing warps but the starts of the debugger.
//
//   the canteen: the light off and on → tea → a ration onto the plate, the
//   beep, off it, a seat, eaten hot → the cup back onto the rack → the fridge
//   → the wash: hands, a whole shower → a note, read and put back → a dry
//   geranium gets water → the radio round → the bell → dice → a drawer: what
//   is in it is somebody's → a burning rover is put out, the extinguisher
//   back on its hook
//
// Usage: node tools/route-touch.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=canteen,wash,note,plant,radio,bell,dice,drawer,fire,lean,seats,beds,knock]
import {runBot} from './region-bot.mjs';
import {installStory} from './story-kit.mjs';

/* eslint-disable no-undef */
/** In the page: the words of this bot. */
function installTouch() {
  const B = window.__bot, {M, G, g, R} = B, H = R.hands, D = R.daily;
  const start = D.jumps.find((j) => j.id === 'touch_note');
  Object.assign(B, {
    H, D,
    held: () => H.held(),
    st: () => R.st.daily,
    idle: (max = 9) => B.until(() => !H.busy, max, () => `the hands come to rest from ${H.rig.cur?.clip}`),
    /** A start of the debugger before a fixture. */
    before: (place, id, d) => { start.at = () => D.stand(place, id, d); B.jump('touch_note'); B.wait(0.3); return D.byId(`${place}/${id}`) ?? B.stop(`no ${place}/${id}`); },
    /** The eyes on a fixture until the dot has it. */
    see: (x, p) => {
      const at = () => (typeof p === 'function' ? p() : p ?? (x.H ? D.handle(x) : x.c.p));
      for (let i = 0; i < 3 && H.focus?.id !== x.id; i++) B.look(at());
      if (H.focus?.id !== x.id) B.stop(`the dot does not find ${x.id}: ${JSON.stringify(H.focus && {kind: H.focus.kind, id: H.focus.id ?? H.focus.e?.id})}, the eyes ${JSON.stringify(g.frame.toLocal(G.eyeWorld()).map((v) => +v.toFixed(2)))}`);
      return M.visorLines();
    },
    /** Eyes on it, E, the hands come to rest; the log of the core's answers. */
    use: (x, p, code = 'KeyE') => { const said = B.see(x, p), n = R.log.length; B.key(code); B.idle(); B.wait(0.15); return {said, visor: M.visorLines(), log: R.log.slice(n).map((l) => `${l.kind}${l.ok ? '' : ': ' + l.reason}`)}; },
    /** Everything in the pack or on the belt of a kind, into the hand: G's quick key would only know the last. */
    fromPack: (kind) => { const r = R.act('thing_draw', {thing: [...R.st.person.belt.filter(Boolean), ...(R.st.person.back?.items ?? [])].find((t) => t.kind === kind)?.id}); H.sync(); B.wait(0.2); return r.ok; },
  });
}
/* eslint-enable no-undef */

await runBot('route-touch', async ({opt, log, check, shot, ev}) => {
  const only = typeof opt.only === 'string' ? opt.only.split(',') : null, part = (n) => !only || only.includes(n);
  await ev(installStory);
  await ev(installTouch);

  if (part('canteen')) {
    const light = await ev(() => {
      const B = __bot, {R} = B;
      B.jump('touch_canteen');
      const x = B.before('hub', 'hub_canteen_switch_1', 0.9), out = {said: B.see(x)};
      B.key('KeyE'); B.idle(); B.wait(0.4);
      out.off = B.st().off.slice(); out.dark = B.D.dark('hub', 'hub_canteen'); out.again = B.see(x);
      return out;
    });
    check('a switch: E puts the light of the room out', light.off.includes('hub/hub_canteen') && light.dark > 0.98 && /погасить/.test(light.said[1]) && /включить/.test(light.again[1]), light);
    await shot('dark');
    const on = await ev(() => { const B = __bot, x = B.D.byId('hub/hub_canteen_switch_1'); B.use(x); B.wait(0.6); return {off: B.st().off, dark: B.D.dark('hub', 'hub_canteen')}; });
    check('and on again', !on.off.length && on.dark === 0, on);

    const tea = await ev(() => {
      const B = __bot, {R} = B, w0 = R.wallet();
      B.jump('touch_canteen'); B.wait(0.3);
      const x = B.D.byId('hub/hub_canteen_tea'), cups = B.D.cupsAt(x), r = B.use(x);
      return {...r, held: B.held()?.data, cups: [cups, B.D.cupsAt(x)], paid: w0 - R.wallet(), drawn: B.H.store.get(B.held()?.id)?.ml};
    });
    check('tea: a cup off the rack, hot tea in it, a credit less', tea.held?.kind === 'cup' && tea.held.ml === 300 && tea.held.hot && tea.cups[0] - tea.cups[1] === 1 && tea.paid === 1 && tea.drawn > 290, tea);
    await shot('tea');
    const sip = await ev(() => { const B = __bot, h0 = B.person().water; B.key('KeyF', 0.6); B.idle(); return {water: B.person().water - h0, warm: B.st().warm_s, visor: B.M.visorLines()}; });
    check('a hot swallow warms', sip.warm > 600, sip);

    const cup = await ev(() => {
      const B = __bot, x = B.D.byId('hub/hub_canteen_tea'), n = B.D.cupsAt(x);
      const r = B.use(x, null, 'KeyG');
      return {...r, held: B.held(), cups: [n, B.D.cupsAt(x)]};
    });
    check('G at the rack puts the cup back', !cup.held && cup.cups[1] - cup.cups[0] === 1, cup);

    const cook = await ev(() => {
      const B = __bot, {R} = B;
      const s = B.before('hub', 'hub_canteen_stove', 0.95);
      if (!B.fromPack('ration')) B.stop('no ration');
      const id = B.held().id, a = B.use(s), laid = {on: B.st().stove['hub/hub_canteen_stove']?.length, held: !!B.held()};
      B.wait(1); const during = B.see(s);
      B.wait(8.2); const ready = B.see(s);
      B.key('KeyE'); B.idle();
      return {a, laid, during, ready, held: B.held()?.data, same: B.held()?.id === id};
    });
    check('a ration on the plate warms in eight seconds', cook.laid.on === 1 && !cook.laid.held && /греется/.test(cook.during[0]) && /горяч/i.test(cook.ready[0]) && cook.held?.hot && cook.same, cook);
    await shot('hot-ration');

    const eat = await ev(() => {
      const B = __bot, {R, g} = B, h0 = R.st.person.health;
      const s = R.spots('seat').filter((q) => q.place === 'hub' && !B.H.ctx.occupied.has(q.spot.id)).sort((a, b) => a.sys.reduce((t, v, i) => t + (v - B.G.eyeWorld()[i]) ** 2, 0) - b.sys.reduce((t, v, i) => t + (v - B.G.eyeWorld()[i]) ** 2, 0))[0];
      B.goTo([s.spot.exit[0], s.spot.exit[2]], {run: false, near: 0.3});
      B.look(s.sys); B.key('KeyE'); B.until(() => R.rest.state === 'sit', 5, 'a seat');
      B.key('KeyF'); B.idle();
      const r = {health: [h0, R.st.person.health], fed: R.st.person.fed_s, seat: s.spot.id, visor: B.M.visorLines()};
      B.key('KeyW'); B.until(() => !g.pose, 5, 'up'); return r;
    });
    check('eaten hot at a table: more health, fed for longer', eat.fed > 4000 && /Горячее/.test(eat.visor[0]), eat);

    const fridge = await ev(() => {
      const B = __bot, {R} = B, x = B.before('hub', 'hub_canteen_fridge', 1.05), a = B.use(x);
      B.wait(1.6);
      const inside = B.H.store.placed.filter((e) => e.tag === 'use:' + x.id).map((e) => e.kind);
      const e = B.H.store.placed.find((q) => q.tag === 'use:' + x.id && q.kind === 'bottle') ?? B.stop('no bottle in the fridge');
      B.look(e.mid); const said = B.M.visorLines();
      const shut = (() => { B.look(B.D.handle(x)); B.key('KeyE'); B.idle(); B.wait(1.4); return {open: B.D.isOpen(x), a: x.a}; })();
      return {a, angle: x.a, inside, said, shut};
    });
    check('a fridge opens, what is in it is somebody’s, it shuts', fridge.inside.length === 3 && /чужое/.test(fridge.said[0]) && /кража/.test(fridge.said[1]) && !fridge.shut.open && fridge.shut.a === 0, fridge);
  }

  if (part('wash')) {
    const sink = await ev(() => { const B = __bot; B.jump('touch_wash'); const x = B.before('hub', 'hub_lockers_sink', 0.85), r = B.use(x); return {...r, clean: B.st().clean_s}; });
    check('a sink: washed hands, wounds heal faster', sink.clean > 600 && sink.log[0] === 'use_wash', sink);
    await shot('sink');
    const shower = await ev(() => {
      const B = __bot, x = B.before('hub', 'hub_lockers_shower', 0.75), a = B.use(x); B.wait(1.5);
      const mid = {on: B.D.shower.x?.id, drops: B.D.water.sh.on};
      B.wait(4.5);
      return {a, mid, clean: B.st().clean_s, on: B.D.shower.x?.id ?? null};
    });
    check('a whole shower', shower.mid.drops && shower.clean > 2000, shower);
    await shot('shower');
    const left = await ev(() => { const B = __bot, x = B.D.byId('hub/hub_lockers_shower'); B.wait(3); B.use(x); B.wait(1); const on = B.D.water.sh.on; B.M.input({KeyS: true}); B.wait(1.6); B.M.input({KeyS: false}); B.wait(1.2); return {on, after: B.D.water.sh.on, visor: B.M.visorLines()}; });
    check('who steps out of it does not waste water', left.on && !left.after, left);
  }

  if (part('note')) {
    const note = await ev(() => {
      const B = __bot, x = B.before('farm', 'farm_nursery_note', 1.0), said = B.see(x);
      B.key('KeyE'); B.wait(1.3);
      return {said, reading: B.D.notes.reading, read: B.st().read, visor: B.M.visorLines()};
    });
    check('a note: the hand brings it to the eyes', note.reading && note.read.includes('farm_nursery') && /место/.test(note.visor[1]), note);
    await shot('note');
    const back = await ev(() => { const B = __bot; B.key('KeyE'); B.wait(1.2); return {reading: B.D.notes.reading, busy: B.H.busy}; });
    check('and puts it back', !back.reading && !back.busy, back);
  }

  if (part('plant')) {
    const plant = await ev(() => {
      const B = __bot, {R} = B, x = B.before('farm', 'farm_nursery_plant', 1.0), dry = B.see(x), wet0 = x.wet;
      const r = B.use(x);
      return {dry, wet0, r};
    });
    check('a dry geranium asks for water', /сухая/.test(plant.dry[0]) && !plant.r.log.length, plant);
    const water = await ev(() => {
      const B = __bot, {R} = B;
      B.jump('hands_pack'); B.key('KeyI'); B.wait(0.5); if (B.H.pack.on) { B.key('KeyI'); B.wait(0.6); }
      const v = [...R.st.person.belt.filter(Boolean), ...R.st.person.back.items].find((t) => t.ml >= 100) ?? B.stop('no water');
      const x = B.before('farm', 'farm_nursery_plant', 1.0);
      R.act('thing_draw', {thing: v.id}); B.H.sync(); B.wait(0.2);
      const ml = B.held().data.ml, r = B.use(x); B.wait(4);
      return {...r, ml: ml - B.held().data.ml, wet: B.st().plants, drawn: x.wet};
    });
    check('and gets it from the bottle', water.ml === 100 && water.wet['farm/farm_nursery_plant'] > 0.9 && water.drawn > 0.9, water);
    await shot('plant');
  }

  if (part('radio')) {
    const radio = await ev(() => { const B = __bot, x = B.before('hostel', 'hostel_common_radio', 0.95), out = []; for (let i = 0; i < 4; i++) { B.use(x); out.push([B.st().radio['hostel/hostel_common_radio']?.name ?? '', B.see(x)[0]]); } return out; });
    check('a radio: news, a record, the garrison, silence', radio[0][0] && radio[1][0] && radio[2][0] && !radio[3][0] && new Set(radio.map((r) => r[0])).size === 4, radio);
    log('the radio says', {radio});
  }

  if (part('bell')) {
    const bell = await ev(() => { const B = __bot, x = B.before('hub', 'hub_bell', 0.9), r = B.use(x); B.wait(0.4); return {...r, visor: B.M.visorLines()}; });
    check('a bell: the cook answers', bell.log[0] === 'use_bell' && /«/.test(bell.visor.join(' ')), bell);
  }

  if (part('dice')) {
    const dice = await ev(() => {
      const B = __bot, {R} = B, x = B.before('camp', 'camp_mess_dice', 1.0), w0 = R.wallet(), out = [];
      for (let i = 0; i < 3; i++) { const w = R.wallet(), r = B.use(x); B.wait(1.8); out.push({log: r.log, d: R.wallet() - w, visor: B.M.visorLines()}); }
      return {out, d: R.wallet() - w0};
    });
    check('dice: the stake moves by the throw', dice.out.every((r) => r.log.includes('use_dice') && [10, 0, -10].includes(r.d)), dice);
    await shot('dice');
  }

  if (part('drawer')) {
    const drawer = await ev(() => {
      const B = __bot, x = B.before('hub', 'hub_control_chest', 1.05), a = B.use(x); B.wait(1.3);
      const e = B.H.store.placed.find((q) => q.tag === 'use:' + x.id) ?? B.stop('nothing in the drawer');
      B.look(e.mid); const said = B.M.visorLines();
      return {a: a.log, out: x.a, said, kinds: B.H.store.placed.map((q) => q.kind)};
    });
    check('a drawer slides out with things in it', drawer.out > 0.3 && /чужое/.test(drawer.said[0]), drawer);
    await shot('drawer');
  }

  if (part('fire')) {
    const fire = await ev(() => {
      const B = __bot, {R, g} = B;
      B.jump('touch_fire'); B.wait(0.4);
      const x = B.D.byId('garage/garage_fire'), e = B.H.store.placed.find((q) => q.tag === 'use:' + x.id) ?? B.stop('no extinguisher on its hook');
      B.look(e.mid); const said = B.M.visorLines(); B.key('KeyE'); B.idle();
      if (B.held()?.kind !== 'extinguisher') B.stop(`not in the hand: ${JSON.stringify(said)}`);
      const f = B.st().fires[0], c = R.vehicles.byId(f.car), p = R.frameOf('garage').toLocal(c.pos);
      const b = g.frame.toLocal(B.G.eyeWorld()), v = [b[0] - p[0], b[2] - p[2]], L = Math.hypot(...v);
      B.goTo([p[0] + v[0] / L * 4.3, p[2] + v[1] / L * 4.3], {near: 0.4});
      const u = B.G.frameUp(g.frame), mid = c.pos.map((q, i) => q + u[i] * 0.8);
      B.look(mid); const health = R.st.person.health;
      B.M.input({KeyF: true}); const t0 = g.t;
      while (!B.st().fires[0]?.out && g.t - t0 < 9) { B.M.lookAt(mid); B.wait(0.1); }
      B.M.input({KeyF: false}); B.idle();
      return {said, car: f.car, s: +(g.t - t0).toFixed(1), fire: B.st().fires[0], charge: B.held().data.charge, health: [health, R.st.person.health], visor: B.M.visorLines()};
    });
    check('a burning rover is put out by foam', fire.fire?.out && fire.charge < 100, fire);
    await shot('foam');
    const hang = await ev(() => {
      const B = __bot, x = B.D.byId('garage/garage_fire'), s = B.D.stand('garage', 'garage_fire', 1.1);
      B.goTo([s.x, s.z], {near: 0.3}); const r = B.use(x); B.wait(0.4);
      return {...r, held: B.held(), on: B.D.items(x).length};
    });
    check('and the extinguisher hangs on its hook again', !hang.held && hang.on === 1, hang);
  }
});
