// The bot of touch (region/daily*.mjs, region/lean.mjs, region/rest.mjs,
// region/daily.rs): the everyday things of the district by the body — the
// eyes on a thing, E, F, G — and nothing warps but the starts of the debugger.
//
//   the canteen: the light off and on → tea → a ration onto the plate, the
//   beep, off it, a seat, eaten hot → the cup back onto the rack → the fridge
//   → the wash: hands, a whole shower → a note, read and put back → a dry
//   geranium gets water → the radio round → the bell → dice → a drawer: what
//   is in it is somebody's → a burning rover is put out, the extinguisher
//   back on its hook → a rail, a counter, a crate, a sill, a vehicle's side to
//   lean on, a back to a wall → every seat and every bed of the district: down,
//   the pack opens, it shuts, up on free floor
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
    /** Feet somewhere in a place, the eyes on a point of it (a start of the debugger). */
    stand: (place, feet, look) => { start.at = () => ({place, x: feet[0], z: feet[2], look, hint: feet[1]}); B.jump('touch_note'); B.wait(0.25); g.toast = null; },
    /** Is there room for a body at the feet `p` of frame `f`? */
    free: (f, p) => !(f.colliders(p[0] - 1, p[2] - 1, p[0] + 1, p[2] + 1) ?? []).some((c) => {
      const y0 = c.type === 'box' ? c.min[1] : c.y0, y1 = c.type === 'box' ? c.max[1] : c.y1, r = 0.299;
      if (c.type === 'floor' || y1 < p[1] + 0.37 || y0 > p[1] + 1.76) return false;
      if (c.type === 'obb') { const dx = p[0] - c.x, dz = p[2] - c.z; return Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r; }
      return p[0] + r > c.min[0] && p[0] - r < c.max[0] && p[2] + r > c.min[2] && p[2] - r < c.max[2];
    }),
    /** Where to stand before an edge of a solid: {feet, look}. */
    edgeOf: (place, id) => {
      const s = R.places[place].solids.find((q) => q.id === id), f = R.frameOf(place), c = [(s.min[0] + s.max[0]) / 2, (s.min[2] + s.max[2]) / 2], h = [(s.max[0] - s.min[0]) / 2, (s.max[2] - s.min[2]) / 2];
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const k of [0, 1, -1, 2, -2, 4, -4, 6, -6, 8, -8, 11, -11, 14, -14, 18, -18, 22, -22, 26, -26]) {
        const u = k * 0.5, w = nx ? h[1] : h[0]; if (Math.abs(u) > Math.max(0, w - 0.25)) continue;
        const p = [c[0] + nx * (h[0] + 0.34) + nz * u, 0, c[1] + nz * (h[1] + 0.34) + nx * u];
        for (const T of [0.76, 0.85, 0.9, 1.0, 1.05, 1.1, 1.2]) { p[1] = s.max[1] - T; const fl = (f.colliders(p[0], p[2], p[0], p[2]) ?? []).some((q) => q.type === 'floor' && Math.abs(q.y - p[1]) < 0.06 && p[0] > q.min[0] && p[0] < q.max[0] && p[2] > q.min[1] && p[2] < q.max[1]) || Math.abs((f.ground?.(p[0], p[2]) ?? 99) - p[1]) < 0.06; if (!fl || !B.free(f, p)) continue; if (R.lean.find(f, p, Math.atan2(nx, nz))?.c.id === id) return {feet: p.slice(), look: [p[0] - nx * 0.8, s.max[1] - 0.1, p[2] - nz * 0.8]}; }
      }
      return null;
    },
    /** Feet on free floor from which the eyes see a point of a place `d` metres away, nothing between: {feet, look}. */
    aside: (place, p, d) => {
      const f = R.frameOf(place), in_ = (q, but) => (f.colliders(q[0] - 0.2, q[2] - 0.2, q[0] + 0.2, q[2] + 0.2) ?? []).some((c) => c.type === 'box' && q[0] > c.min[0] && q[0] < c.max[0] && q[2] > c.min[2] && q[2] < c.max[2] && q[1] > c.min[1] && q[1] < c.max[1] && !but);
      for (const k of [1, 1.15, 0.9, 1.3]) for (let i = 0; i < 32; i++) {
        const a = i / 32 * 6.2832, q = [p[0] + Math.sin(a) * d * k, 0, p[2] + Math.cos(a) * d * k];
        if (!B.free(f, q) || !(f.colliders(q[0], q[2], q[0], q[2]) ?? []).some((c) => c.type === 'floor' && Math.abs(c.y) < 0.05)) continue;
        let ok = true; for (let t = 0.05; t < 0.94 && ok; t += 0.05) ok = !in_([q[0] + (p[0] - q[0]) * t, 1.6 + (p[1] - 1.6) * t, q[2] + (p[2] - q[2]) * t]);
        if (ok) return {feet: q, look: p};
      }
      return B.stop(`nowhere to stand ${d} m from ${p} in ${place}`);
    },
    /** Does a person (a body since ADR 0095) sit or stand between the eyes and this system point? */
    behind: (sys) => {
      const f = g.frame, o = f.toLocal(G.eyeWorld()), q = f.toLocal(sys), v = q.map((x, i) => x - o[i]);
      return (f.colliders(Math.min(o[0], q[0]), Math.min(o[2], q[2]), Math.max(o[0], q[0]), Math.max(o[2], q[2])) ?? []).some((c) => {
        if (c.id !== 'folk' || c.type !== 'box') return false;
        let a = 0, b = 1;
        for (let i = 0; i < 3; i++) { const t = [(c.min[i] - o[i]) / v[i], (c.max[i] - o[i]) / v[i]].sort((x, y) => x - y); a = Math.max(a, t[0]); b = Math.min(b, t[1]); }
        return a <= b;
      });
    },
    /** How far each wrist is from the line of the edge that one leans on, m. */
    onEdge: () => {
      M.settle(1); // the arms are put where they are when a picture is drawn
      const e = R.lean.st.edge, rig = H.rig, q = rig.camQ, eye = rig.eye;
      return [rig.R, rig.L].map((a) => { const v = a.w.clone().applyQuaternion(q), l = g.frame.toLocal([eye[0] + v.x, eye[1] + v.y, eye[2] + v.z]), d = [l[0] - e.p[0], l[2] - e.p[2]]; return +Math.hypot(l[1] - e.p[1], d[0] * e.n[0] + d[1] * e.n[2]).toFixed(3); });
    },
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
      const B = __bot, x = B.before('farm', 'farm_nursery_note', 0.75), said = B.see(x);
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
      const B = __bot, {R} = B, x = B.before('camp', 'camp_mess_dice', 1.4), w0 = R.wallet(), out = [];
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

  if (part('lean')) {
    const rail = await ev(() => {
      const B = __bot, {R, g, G, M} = B, rig = B.H.rig;
      B.jump('lean_tower'); g.toast = null; B.wait(1.3);
      const said = M.visorLines(), stood = G.eyeWorld(); B.key('KeyE'); B.wait(1.0);
      const on = {state: R.lean.state, visor: M.visorLines(), hands: B.onEdge()}, e0 = g.frame.toLocal(G.eyeWorld()), over = e0[2] - R.lean.st.edge.p[2];
      const u = G.frameUp(g.frame), eye = G.eyeWorld(), f = g.frame.dirToSys([0, 0, -1]);
      B.look(eye.map((v, i) => v + f[i] * 0.6 - u[i] * 2)); B.wait(0.9);
      const e1 = g.frame.toLocal(G.eyeWorld()), down = {pitch: g.head.pitch, over: e1[2] - R.lean.st.edge.p[2], hands: B.onEdge()};
      void stood; void rig;
      B.key('KeyS'); B.until(() => !g.pose, 2, 'a step ends it'); B.wait(0.3);
      return {said, on, over, down, feet: g.frame.toLocal(G.eyeWorld())};
    });
    check('a rail: E brings the hands onto it, the eyes over it', /Вышка/.test(rail.said[0]) && /облокотиться/.test(rail.said[1]) && rail.on.state === 'edge' && rail.over < 0.02 && rail.on.hands.every((d) => d < 0.2), rail);
    check('looking down one leans over further, the hands stay', rail.down.pitch < -0.9 && rail.down.over < rail.over - 0.08 && rail.down.hands.every((d) => d < 0.2), rail.down);
    const many = await ev(() => {
      const B = __bot, {R, g, M} = B, out = [];
      for (const [place, id, what] of [['hub', 'hub_counter', 'a counter'], ['hub', 'hub_diner1_table_top', 'a table'], ['hub', 'out_a_1_1', 'a crate'], ['smelter', 'smelter_office_w3', 'a window sill'], ['garage', 'garage_bench_top', 'a bench'], ['works', 'range_rest', 'the rest of the range'], ['camp', 'camp_stove', 'a stove'], ['icework', 'pump_desk', 'a desk']]) {
        const s = B.edgeOf(place, id);
        if (!s) { out.push([what, 'nobody can stand before it']); continue; }
        B.stand(place, s.feet, s.look); B.wait(1.1);
        const said = M.visorLines()[1] || M.visorLines()[0]; R.lean.on(R.lean.at()); B.wait(1.0);
        out.push([what, R.lean.state, said, R.lean.state ? Math.max(...B.onEdge()) : null]);
        B.key('KeyS'); B.wait(0.5); if (g.pose) B.stop(`a step does not end leaning on ${what}`);
      }
      return out;
    });
    check('a counter, a table, a crate, a sill, a bench, a desk: one can lean on each', many.every((m) => m[1] === 'edge' && m[3] < 0.2), many);
    const views = await ev(() => {
      const B = __bot, {R, g, M} = B, out = [];
      for (const {place, spot} of R.spots('lean')) {
        const a = spot.yaw * Math.PI / 180, o = [Math.sin(a), Math.cos(a)];
        B.stand(place, [spot.pos[0] + o[0] * 0.42, spot.pos[1] - 1.1, spot.pos[2] + o[1] * 0.42], [spot.pos[0] - o[0] * 6, spot.pos[1] - 0.6, spot.pos[2] - o[1] * 6]); B.wait(1.2);
        const l = M.visorLines(); B.key('KeyE'); B.wait(0.9); out.push([spot.id, l[0], R.lean.state]); B.key('KeyS'); B.wait(0.5);
      }
      return out;
    });
    check('every place with a view says so and lets one lean', views.length >= 8 && views.every((v) => v[1] && v[2] === 'edge'), views);
    const car = await ev(() => {
      const B = __bot, {R, g, M} = B, out = [];
      for (const c of R.vehicles.cars) {
        if (!c || out.length >= 2) continue;
        const pl = R.ground.placeAt(c.pos, -6); if (!pl) continue;
        const f = pl.frame, at = f.toLocal(c.pos), y = at[1];
        B.stand(pl.id, [at[0], at[1], at[2] - 5], at); M.settle(1); // near it, and drawn: a far one stops nobody
        for (let a = 0; a < 48 && out.length < 2; a++) for (const r of [1.5, 1.8, 2.1, 2.4, 2.8]) {
          const p = [at[0] + Math.sin(a / 48 * 6.2832) * r, y, at[2] + Math.cos(a / 48 * 6.2832) * r], e = R.lean.find(f, p, a / 48 * 6.2832);
          if (!e || !String(e.c.id).startsWith('car:') || !B.free(f, p)) continue;
          B.stand(pl.id, p, at); B.wait(1.1); const l = M.visorLines(); R.lean.on(R.lean.at()); B.wait(1.0);
          out.push([c.id, R.lean.state, l, R.lean.state ? Math.max(...B.onEdge()) : null, +e.T.toFixed(2)]); B.key('KeyS'); B.wait(0.5); break;
        }
      }
      return out;
    });
    check('the side of a vehicle holds one too', car.length > 0 && car.every((c) => c[1] === 'edge'), car);
    const wall = await ev(() => {
      const B = __bot, {R, g, M} = B, x = B.before('hub', 'hub_lobby_note', 0.31);
      g.body.yaw += Math.PI; g.body.pitch = -0.1; B.wait(2.0);
      const said = M.visorLines(); B.key('KeyE'); B.wait(1.0); const s = R.lean.state; B.key('KeyW'); B.wait(0.5); void x;
      return {said, s, after: g.pose};
    });
    check('a back to a wall, the arms folded', /стене/.test(wall.said[1]) && wall.s === 'wall' && !wall.after, wall);
    const past = await ev(() => {
      const B = __bot, {g, M} = B, s = B.edgeOf('hub', 'hub_counter');
      B.stand('hub', s.feet, s.look); const n = [s.look[2] - s.feet[2], s.feet[0] - s.look[0]], L = Math.hypot(...n), lines = [];
      g.body.yaw = Math.atan2(-n[0] / L, -n[1] / L); B.M.input({KeyW: true});
      for (let i = 0; i < 12; i++) { B.wait(0.1); lines.push(M.visorLines().join('|')); }
      B.M.input({KeyW: false}); return lines.filter((l) => /облокот/.test(l)).length;
    });
    check('who walks past an edge is told nothing', past === 0, past);
  }

  if (part('knock')) {
    const thrown = await ev(() => {
      const B = __bot, {R, g, G, M} = B, H = B.H, f = g.frames.hub;
      B.jump('touch_canteen'); // a ration in the pack
      const s = B.aside('hub', [-61.8, 0.83, -28.5], 1.7), near = () => R.st.person.world.find((t) => t.kind === 'bottle' && Math.hypot(f.toLocal(t.pos)[0] + 61.8, f.toLocal(t.pos)[2] + 28.5) < 6);
      B.stand('hub', s.feet, s.look); H.empty(); const id = near().id, was = f.toLocal(near().pos); if (!B.fromPack('ration')) B.stop('no ration in the pack'); B.idle(); B.wait(0.3);
      const mine = B.held().id, u = G.frameUp(g.frame);
      // A little over the bottle: the hand throws a little up, the moon pulls weakly.
      const e = H.store.get(id), eye = G.eyeWorld(), d = Math.hypot(...e.sys.map((v, i) => v - eye[i])); B.look(e.sys.map((v, i) => v + u[i] * (0.09 - 0.18 * d + 0.13)));
      M.input({KeyX: true}); B.wait(1.1); M.input({KeyX: false}); B.until(() => !B.held(), 2, 'it leaves the hand');
      let fly = 0, shown = 0; for (let t = 0; t < 4; t += 0.05) { B.wait(0.05); const q = H.store.get(id); if (q?.fly) fly++; if (q?.fly && q.fly.t > 0) shown++; }
      const now = R.st.person.world.find((t) => t.id === id), l = f.toLocal(now.pos), r = R.st.person.world.find((t) => t.id === mine);
      return {id, was: was.map((v) => +v.toFixed(2)), now: l.map((v) => +v.toFixed(2)), tip: now.tip, fly, shown, ration: r && f.toLocal(r.pos).map((v) => +v.toFixed(2)), drawn: +Math.hypot(...H.store.get(id).sys.map((v, i) => v - now.pos[i])).toFixed(3)};
    });
    check('a thrown ration knocks a bottle off its table: it flies, falls and stays on its side', thrown.now[1] < 0.2 && thrown.tip === true && thrown.fly > 5 && thrown.shown > 5 && thrown.drawn < 0.25, thrown);
    const kick = await ev(({id}) => {
      const B = __bot, {R, g} = B, f = g.frames.hub, at = () => f.toLocal(R.st.person.world.find((t) => t.id === id).pos), a = at();
      let s = null; for (let i = 0; i < 24 && !s; i++) { const p = [a[0] + Math.sin(i / 24 * 6.2832) * 1.4, a[1], a[2] + Math.cos(i / 24 * 6.2832) * 1.4]; if ([1, 0.75, 0.5, 0.25, -0.2].every((k) => B.free(f, [a[0] + (p[0] - a[0]) * k, a[1], a[2] + (p[2] - a[2]) * k]))) s = p; }
      if (!s) return {a, none: true};
      B.stand('hub', s, [a[0] + (a[0] - s[0]) * 2, a[1] + 1.2, a[2] + (a[2] - s[2]) * 2]); B.M.input({KeyW: true}); B.wait(1.3); B.M.input({KeyW: false}); B.wait(1.5);
      const b = at(); return {a, b, d: +Math.hypot(b[0] - a[0], b[2] - a[2]).toFixed(2)};
    }, {id: thrown.id});
    check('a foot that walks into it kicks it away', kick.d > 0.25, kick);
    const shot = await ev(() => {
      const B = __bot, {R, g, G, M} = B, f = g.frames.icework, W = M.work.W, at = [-57.7, 1.02, -32.6];
      const s = B.aside('icework', at, 2.6); B.stand('icework', s.feet, s.look); B.H.empty(); B.wait(0.3);
      const t = () => R.st.person.world.filter((x) => x.kind === 'bottle').map((x) => ({id: x.id, ml: x.ml, tip: x.tip, l: f.toLocal(x.pos)})).filter((x) => Math.hypot(x.l[0] - at[0], x.l[2] - at[2]) < 5), before = t(), it = before.sort((a, b) => Math.abs(a.l[0] - at[0]) - Math.abs(b.l[0] - at[0]))[0];
      B.key('Digit2'); B.wait(1.2); const u = G.frameUp(g.frame), p = f.toSys(it.l); B.look(p.map((v, i) => v + u[i] * 0.08));
      B.key('Mouse0'); B.wait(3); const after = t().find((x) => x.id === it.id); if (W.tool === 'carbine') B.key('Digit2');
      return {it, after, feet: s.feet};
    });
    // It stands on a shelf with a wall behind: it hits that and stays there on its side.
    check('a shot knocks a bottle over and lets its water out', shot.after && shot.it.ml > 0 && shot.after.ml === 0 && shot.after.tip === true && Math.hypot(shot.after.l[0] - shot.it.l[0], shot.after.l[2] - shot.it.l[2]) > 0.08, shot);
  }

  for (const kind of ['seat', 'bed']) if (part(kind + 's')) {
    const all = await ev((kind) => {
      const B = __bot, {R, g, G, M} = B, H = B.H, bad = [], how = {}; let n = 0, taken = 0, behind = 0;
      for (const {place, spot, sys} of R.spots(kind)) {
        const id = `${place}/${spot.id}`;
        B.stand(place, spot.exit, spot.pos); H.empty();
        if (H.ctx.occupied.has(spot.id)) { taken++; B.look(sys); if (H.focus?.id === spot.id) bad.push([id, 'offers a place where somebody sits']); continue; }
        n++;
        // Of a bed also its foot and its head: a bunk has a hood over one half.
        const y = spot.yaw / 57.29578, ax = kind === 'bed' ? g.frame.dirToSys([-Math.sin(y), 0, -Math.cos(y)]) : [0, 0, 0];
        for (let i = 0; i < 6 && H.focus?.id !== spot.id; i++) B.look(sys.map((v, k) => v + G.frameUp(g.frame)[k] * ((i % 3) * 0.05) + ax[k] * [0, -0.5, 0.5, -0.65, 0, 0][i]));
        // The inner place of a booth whose outer one is taken: nobody climbs over the neighbour.
        if (H.focus?.id !== spot.id && B.behind(sys)) { behind++; continue; }
        if (H.focus?.id !== spot.id) { bad.push([id, 'the dot does not find it', H.focus?.kind, H.focus?.id ?? H.focus?.e?.kind]); continue; }
        B.key('KeyE');
        const want = kind === 'bed' ? 'lie' : 'sit';
        for (let t = 0; t < 3.2 && R.rest.state !== want; t += 0.1) B.wait(0.1);
        if (R.rest.state !== want) { bad.push([id, 'does not ' + want]); continue; }
        B.key('KeyI');
        for (let t = 0; t < 2.5 && H.pack.st.phase !== 'on'; t += 0.1) B.wait(0.1);
        const st = H.pack.st;
        if (!H.pack.on || st.phase !== 'on') { bad.push([id, 'the pack does not open', M.visorLines()]); continue; }
        B.wait(0.2); how[st.how] = (how[st.how] ?? 0) + 1;
        // It is before the eyes, and not in a wall or a table.
        const {eye, dir} = R.eyeDir(), c = g.frame.toSys(st.end), v = c.map((q, i) => q - eye[i]), L = Math.hypot(...v), a = Math.acos(v.reduce((s, q, i) => s + q * dir[i], 0) / L) * 57.3;
        if (a > 32) bad.push([id, `the pack is ${a.toFixed(0)}° off the look`]);
        // The chair itself is under the knees that hold it, not in its way.
        const own = (q) => spot.pos[0] > q.min[0] && spot.pos[0] < q.max[0] && spot.pos[2] > q.min[2] && spot.pos[2] < q.max[2] && spot.pos[1] > q.min[1] && spot.pos[1] < q.max[1] && q.max[1] < spot.pos[1] + 0.8;
        if (st.how === 'tight') bad.push([id, 'no free place for the pack']);
        const p = st.end, hit = (g.frame.colliders(p[0] - 1, p[2] - 1, p[0] + 1, p[2] + 1) ?? []).filter((q) => q.type === 'box' && !own(q) && q.max[1] > p[1] + 0.05 && q.min[1] < p[1] + 0.13 && p[0] > q.min[0] - 0.16 && p[0] < q.max[0] + 0.16 && p[2] > q.min[2] - 0.16 && p[2] < q.max[2] + 0.16).map((q) => q.id);
        if (hit.length) bad.push([id, `the pack stands in ${hit}`]);
        B.key('KeyI');
        for (let t = 0; t < 1.5 && H.pack.on; t += 0.1) B.wait(0.1);
        if (H.pack.on) { bad.push([id, 'the pack does not shut']); continue; }
        B.key('KeyW');
        for (let t = 0; t < 3 && g.pose; t += 0.1) B.wait(0.1);
        if (g.pose) { bad.push([id, 'does not stand up']); continue; }
        if (!B.free(g.frame, g.body.pos)) bad.push([id, 'the feet are in a solid']);
        if (Math.hypot(g.body.pos[0] - spot.pos[0], g.body.pos[2] - spot.pos[2]) > Math.max(1.5, Math.hypot(spot.exit[0] - spot.pos[0], spot.exit[2] - spot.pos[2]) + 0.1)) bad.push([id, 'thrown away from it']);
      }
      return {n, taken, behind, how, bad};
    }, kind);
    log(`every ${kind}`, {n: all.n, taken: all.taken, behind: all.behind, how: all.how});
    check(kind === 'bed' ? 'every bed: lie down, the pack opens over the knees, it shuts, up on free floor' : 'every seat: sit down, the pack opens, it shuts, up on free floor', all.n > 30 && !all.bad.length, {...all, bad: all.bad.slice(0, 20)});
  }
});
