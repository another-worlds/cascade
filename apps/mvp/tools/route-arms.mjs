// The bot of the weapons: does with the keys and the gaze what a player does.
//
//   make      two own ingots → the submachine gun is chosen on the bench's
//             screen, its units are made, seated and fastened by hand; bursts
//             in the hall at 16 m; it is sold at the desk of «Север» for more
//             than the ingots cost, and the next one would be cheaper
//   lane      the rifle on the open lane: scope, charge, three shots at 150 m,
//             the cell is changed; the shotgun: dead at 8 m, nothing at 50 m
//   armoury   the garrison's rack: a weapon is taken, looked at, hung back,
//             taken again with a grenade, paid for at the desk, carried out:
//             nobody minds; another one is carried out unpaid: it is a theft
//   market    the black market buys the stolen one, for less
//   throw     a smoke canister, a flash and a grenade on the lane: the arc
//             tells the place, the fuse runs from the lever, near is dangerous
//   raid      a raid on the road: smoke between them and the player, a grenade
//             at the raiders, the weapon of a fallen one is taken and fired
//
// Checks: the money of all accounts stays the same, every accepted act was
// within the reach of the hands (BODY-2), the eyes never jumped (WORLD-2), no
// error on the page.
//
// Usage: node apps/mvp/tools/route-arms.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=make,lane,armoury,market,throw,raid]
// Writes OUT_DIR/arms.json and pictures; exits 1 when something is wrong.
import {argsOf, createBot} from './road-bot.mjs';
import {BENCH, LANE, installForge} from './forge-steps.mjs';

const {build, out, opt} = argsOf('usage: node tools/route-arms.mjs BUILD_DIR OUT_DIR [--only=make,lane,armoury,market,throw,raid] [--node]');
const want = (k) => !opt.only || opt.only.split(',').includes(k);
const {run, step, check, shot, report, fresh} = await createBot({build, out, opt, name: 'arms'});

/* eslint-disable no-undef */
/** In the page: what this bot adds to the hands of road-bot.mjs. */
function installArms() {
  const B = window.__bot, {M, g, R} = B, H = () => R.arms.held.S, go = B.go;
  Object.assign(B, {
    jump: (id) => { M.input({Mouse0: false, Mouse2: false, KeyE: false}); const r = M.debug.jump(id); go(1); return r; },
    in: (place, p) => g.frames[place].toSys(p),
    hand: () => R.st.person?.hand ?? null,
    money: () => ({wallet: R.wallet(), sum: JSON.parse(M.core.state()).money_sum}),
    count: (kind) => R.log.filter((x) => x.kind === kind).length,
    /** The facts of a kind that came since `from` (the core's own list of them). */
    fact: (kind) => (R.facts ?? []).filter((f) => f.kind === kind),
    /** Health and the suit's armour together. */
    whole: () => { const f = M.work.W.fight.data.fighter; return f.health + f.armour; },
    say: () => JSON.stringify(M.visorLines?.() ?? null),
    /** The eyes on a point, then E. */
    use: (p, s = 0.6) => { B.eyes(p); const said = R.prompt(); B.key('KeyE'); go(s); return said; },
    press: (id, button) => {
      const p = R.screens.pointOf(id, button);
      if (!p) B.stop(`no button ${button} on ${id}: ${R.screens.buttons(id).join(' | ')}`);
      B.eyes(p); const said = R.prompt(); B.key('KeyE'); go(0.4);
      return {said, note: R.screens.byId[id].note?.text ?? null};
    },
    /** The eyes on a thing that is drawn until it lights up (another one may lie over its middle), E. */
    grab: (e) => {
      const H2 = R.hands, m = e.mid ?? e.sys, i = e.size.indexOf(Math.max(...e.size)), v = e.group.position.clone().set(0, 0, 0).setComponent(i, e.size[i] / 2).applyQuaternion(e.q);
      for (const k of [0, 0.5, -0.5, 0.85, -0.85]) { B.eyes([m[0] + v.x * k, m[1] + v.y * k, m[2] + v.z * k]); if (H2.focus?.e?.id === e.id) break; }
      const said = R.prompt(); B.key('KeyE'); go(1.4);
      return said;
    },
    /** The new weapon up, in the aim, the sight on `to` all the time as a hand holds it. */
    aim: (to, s = 0.6) => { M.input({Mouse2: true}); for (let t = 0; t < s; t += 0.05) { M.lookAt(to); go(0.05); } },
    /** One shot; `hold`: the charge. */
    shot: (to, hold = 0.05) => {
      const n = R.log.filter((x) => x.kind === 'carbine_fire' && x.ok).length;
      M.lookAt(to); M.input({Mouse0: true});
      for (let t = 0; t < hold; t += 0.05) { M.lookAt(to); go(0.05); }
      M.input({Mouse0: false}); go(0.02);
      const now = R.log.filter((x) => x.kind === 'carbine_fire' && x.ok).length;
      if (now === n) B.stop(`the shot did not leave: ${B.say()} ${JSON.stringify(R.log.at(-1))} ${JSON.stringify({up: H().up, pump: H().pump, reload: H().reload, charge: H().charge, left: H().left})}`);
      return now - n;
    },
    /** A burst of `s` seconds, held down as a hand does. */
    burst: (to, s) => { const n = H().fired; M.input({Mouse0: true}); for (let t = 0; t < s; t += 1 / 60) { M.lookAt(to); M.advance(1 / 60); } M.input({Mouse0: false}); go(0.3); return H().fired - n; },
    /** The series of a target of the range. */
    series: (id) => { R.refresh(); const f = R.st.forge, r = f.range?.target === id ? f.range : f.faces?.[id]; return r ? {target: id, fired: r.fired, hits: r.hits, group_cm: r.group_cm, weapon: r.weapon} : null; },
    /** A throw at `to` (a system point, or a function that gives it): the button is held until the mark is there, the look goes up when the arm has no more. */
    toss: (key, to, o = {}) => {
      const T = R.arms.throws, eye = () => B.G.eyeWorld(), len = (a) => Math.hypot(...a), at = () => (typeof to === 'function' ? to() : to), up = R.geo.axes(...R.geo.xz(at()))[1];
      if (!T.held()) { B.key(key); go(0.9); }
      if (!T.held()) B.stop(`nothing to throw in the hand after ${key}: ${JSON.stringify(B.hand())} ${B.say()}`);
      const kind = T.held().kind, far = () => len(at().map((v, i) => v - eye()[i])), d0 = far();
      let lift = o.lift ?? Math.min(0.22, 0.02 + d0 * 0.004), best = null;
      const look = () => { const e = eye(), p = at(), d = far(); M.lookAt(e.map((v, i) => v + (p[i] - v) / d + up[i] * lift)); };
      look(); go(0.1); M.input({Mouse0: true});
      if (o.cook) { go(0.3); B.key('Mouse2'); if (!T.S.cook) B.stop(`it is not cooked: ${B.say()}`); if (o.cook > 0) go(o.cook); }
      if (o.hold) go(o.hold); // a short press is a weak throw
      for (let i = 0; i < 60 && !o.hold; i++) {
        look(); go(0.1); const a = T.S.aim; if (!a) continue;
        const p = a.ground ?? a.at, l = len(p.map((v, j) => v - eye()[j])); best = {off: len(p.map((v, j) => v - at()[j])), l};
        // The mark is on it: let go. Too far already (a held fuse): the look goes down; the arm has no more: up.
        if (Math.abs(l - far()) < 0.7 || (T.S.cook && T.S.cook - g.t < 0.7)) break;
        // The way of a throw is v² · sin 2a / g: how much the look must turn for the metres that are left.
        const v = 4.5 + 10.5 * T.S.k, turn = Math.max(-0.08, Math.min(0.08, (far() - l) * 0.7 * 1.62 / (2 * v * v)));
        if (l > far() || T.S.k >= 1) lift += turn;
        if (lift < -0.9 || lift > 0.9) break;
      }
      const lines = R.prompt(); M.input({Mouse0: false});
      const n = B.count('arms_throw'), t0 = g.t; while (B.count('arms_throw') === n && g.t - t0 < 1.5) go(0.05);
      const last = R.log.filter((x) => x.kind === 'arms_throw').at(-1);
      if (B.count('arms_throw') === n || !last.ok) B.stop(`the throw did not leave the hand: ${B.say()} ${JSON.stringify(last ?? null)}`);
      return {kind, d: +d0.toFixed(1), off: best && +best.off.toFixed(1), k: +T.S.k.toFixed(2), lift: +lift.toFixed(2), lines};
    },
    /** A run over open ground, straight; round what stands in the way when it stops. */
    dash: (p, near = 1, max = 60) => {
      const t0 = g.t, left = () => Math.hypot(g.body.pos[0] - p[0], g.body.pos[2] - p[2]);
      while (left() > near && g.t - t0 < max) { const was = left(); M.autopilot.walk([p], {tol: near * 0.8, run: true, timeout: 20}); go(1); if (was - left() < 0.7 && left() > near) { B.walk(p, near); break; } }
      M.autopilot.stop(); go(0.1); return +(g.t - t0).toFixed(1);
    },
    /** The side of the raid's truck that the raiders do not see; `z` metres from its middle along it. */
    behind: (z) => { const c = R.vehicles.byId(B.raid().truck), l = B.foes().reduce((a, m) => a + R.helpers.qunrot(c.q, m.pos.map((v, i) => v - c.pos[i]))[0], 0); return g.frame.toLocal(R.vehicles.toSys(c.id, [-(Math.sign(l) || 1) * (c.def.wid / 2 + 1.0), 0, z])); },
    near: () => B.foes().sort((a, b) => a.d - b.d)[0],
    /** Wait for the burst of what was thrown. */
    boom: (max = 6) => { const T = R.arms.throws, n = T.S.booms; B.until(() => T.S.booms > n, max, 'the burst'); },
    foes: () => R.squads.people.list.filter((m) => m.side > 0.5 && m.pose !== 7 && m.pose !== 8),
    end: () => { go(0.4); return {...B.money(), reach: B.reach(), jumps: g.checks?.world2Body ?? null}; },
  });
  return Object.keys(B).length;
}
/* eslint-enable no-undef */

await run(async (first) => {
  let page = first, parts = 0;
  /** Every part starts in a world of its own, so none depends on what another one left. */
  const part = async (name) => { if (!want(name)) return false; if (parts++) page = await fresh(); await page.evaluate(installForge); await page.evaluate(installArms); return true; };
  /** A step of forge-steps.mjs. */
  const forge = (label, fn, ...a) => step(label, (B, [f, x]) => { const r = B.forge[f](...x) ?? {}; if (r.failed) B.stop(r.failed); return r; }, [fn, a]);
  const forgeAll = async (steps) => { for (const [name, ...s] of steps) if (name === 'shot') await shot(s[0]); else await forge(name, ...s); };
  const honest = async (what) => {
    const e = await step(`${what}: счёт`, (B) => B.end());
    check(`${what}: деньги сходятся, руки не длиннее рук, глаза не прыгали`, e.sum === 0 && e.reach.length === 0 && !e.jumps, e);
    return e;
  };

  if (await part('raid')) {
    await step('150 м до налёта, гранаты на поясе', (B) => { B.jump('arms_raid'); const r = B.raid(); return {phase: r?.phase, foes: r?.foes, belt: (B.R.st.person.belt ?? []).map((x) => x?.kind), hand: B.hand()?.kind, sling: B.R.st.person.sling?.kind}; });
    await step('мина, грузовик стоит', (B) => { const t = B.until(() => B.raid()?.phase === 'fight', 40, 'the mine'); B.go(1); return {t, arms: B.foes().map((m) => m.arm)}; });
    const close = await step('бегом за грузовик', (B) => { const t = B.dash(B.behind(0), 1, 60); return {t, d: +(B.near()?.d ?? -1).toFixed(0), health: B.health(), phase: B.raid()?.phase}; });
    const smoke = await step('дым перед ними', (B) => {
      const c = B.R.vehicles.byId(B.raid().truck); B.dash(B.behind(c.def.len / 2 + 1.2), 0.6, 10);
      const e = B.G.eyeWorld(), m = B.near(), k = Math.min(0.55, 16 / m.d), up = B.R.geo.axes(...B.R.geo.xz(e))[1], at = e.map((v, i) => v + (m.pos[i] - v) * k - up[i] * 1.4);
      const t = B.toss('Digit3', at); B.dash(B.behind(0), 0.7, 10); B.go(2.5);
      return {...t, clouds: B.R.st.arms.clouds.length, health: B.health(), foe: +m.d.toFixed(0)};
    });
    await shot('raid-smoke');
    check('дым встал на дороге', smoke.clouds >= 1, smoke);
    const frag = await step('граната в налётчиков', (B) => {
      const c = B.R.vehicles.byId(B.raid().truck), t0 = B.g.t, n = B.foes().length;
      // Behind the truck until one of them is within a throw.
      while (B.near() && B.near().d > 42 && B.g.t - t0 < 45) B.go(0.25);
      const m = B.near(); if (!m) B.stop('nobody is left to throw at');
      B.dash(B.behind(c.def.len / 2 + 1.2), 0.6, 10);
      const t = B.toss('Digit4', () => (B.near() ?? m).pos); B.dash(B.behind(0), 0.7, 10); B.go(1.5);
      return {...t, waited: +(B.g.t - t0).toFixed(0), foes: [n, B.foes().length], foe: +m.d.toFixed(0), booms: B.R.arms.throws.S.booms, health: B.health()};
    });
    await shot('raid-frag');
    const fight = await step('карабин и бой', (B) => {
      if (B.hand()) { B.key('KeyG'); B.go(1); }
      if (!B.M.work.W.fight.carbine) { B.key('Digit2'); B.go(0.9); }
      if (!B.M.work.W.fight.carbine) B.stop(`no carbine: ${JSON.stringify(B.hand()?.kind)} ${B.say()}`);
      const t0 = B.g.t, half = B.R.vehicles.byId(B.raid().truck).def.len / 2 + 1.2; let none = 0, low = false, corner = 1;
      const off = () => B.M.input({Mouse0: false, Mouse2: false}), to = (z) => { off(); try { B.dash(B.behind(z), 0.7, 12); } catch { /* the next look */ } };
      // Who runs away with the crates is still a target.
      while (B.g.t - t0 < 200 && B.foes().length && (B.raid()?.phase === 'fight' || B.near().d < 75) && B.g.frame.id === 'ground') {
        // Hit hard he sits behind the truck until the health is back, as a person would.
        if (!low && B.health() < 55) { low = true; to(0); }
        if (low) { if (B.health() < 88) { B.go(0.2); continue; } low = false; to(corner * half); }
        none = B.rifle(75) ? 0 : none + 0.1; B.go(0.1);
        if (none > 3) { none = 0; corner = -corner; to(corner * half); }
      }
      off(); B.go(1);
      return {t: +(B.g.t - t0).toFixed(0), foes: B.foes().length, phase: B.raid()?.phase, health: B.health(), loot: B.R.st.arms.loot.length, frame: B.g.frame.id};
    });
    const loot = await step('оружие павшего', (B) => {
      if (B.M.work.W.fight.carbine) { B.key('Digit2'); B.go(0.8); }
      if (B.hand()) { B.key('KeyG'); B.go(1); }
      const ids = new Set(B.R.st.arms.loot), w = B.R.st.person.world.filter((x) => ids.has(x.id)).map((x) => ({...x, p: x.pos ?? x.at ?? x.loc?.pos})).filter((x) => x.p).map((x) => ({...x, d: Math.hypot(...x.p.map((v, i) => v - B.G.eyeWorld()[i]))})).filter((x) => x.kind !== 'carbine').sort((a, b) => a.d - b.d);
      if (!w.length) B.stop(`nothing lies about: ${JSON.stringify(B.R.st.arms.loot)} ${JSON.stringify(B.R.st.person.world).slice(0, 300)}`);
      const it = w[0], q = B.g.frame.toLocal(it.p), t = B.walk([q[0], q[1], q[2]], 0.9);
      B.eyes(it.p); const lines = B.R.prompt(), n = B.R.st.arms.cells[it.id]; B.key('KeyE'); B.go(1.6);
      return {kind: it.kind, d: +it.d.toFixed(0), t, lines, left: n, hand: B.hand()?.kind ?? null, owner: B.hand()?.owner ?? null, drawn: B.R.arms.held.S.kind};
    });
    await shot('loot');
    check('оружие павшего взято с тем, что осталось в ячейке', loot.hand === loot.kind && loot.left > 0, loot);
    const fire = await step('и стреляет', (B) => {
      const k = B.hand().kind, e = B.G.eyeWorld(), up = B.R.geo.axes(...B.R.geo.xz(e))[1], d = B.R.eyeDir().dir, to = e.map((v, i) => v + d[i] * 30 - up[i] * 0.4);
      const was = B.R.st.arms.guns[k].left; B.aim(to, 1); B.shot(to, k === 'rifle' ? 0.8 : 0.05); B.M.input({Mouse2: false}); B.go(1);
      return {k, left: [was, B.R.st.arms.guns[k].left]};
    });
    check('подобранное стреляет своей ячейкой', fire.left[1] < fire.left[0], fire);
    check('граната и дым в бою', frag.kind === 'frag' && smoke.kind === 'smoke', {frag, close, fight});
    await honest('налёт');
  }

  if (await part('make')) {
    await step('у верстака, два своих слитка', (B) => { B.jump('arms_bench'); return {hand: B.hand()?.name, wallet: B.money().wallet}; });
    // The body with a stock and the long barrel are of alloy: his own ingots go into them.
    await forgeAll(BENCH.flatMap((s) => (s[0] === 'the carbine' ? [['the submachine gun', 'press', 'works_forge', 'r:smg'], ['a stock', 'press', 'works_forge', 'o:body:m_body_stock'], ['a long barrel', 'press', 'works_forge', 'o:barrel:m_barrel_long']] : [s])));
    const made = await step('пистолет-пулемёт в руках', (B) => { B.go(0.6); const h = B.hand(); return {kind: h?.kind, name: h?.name, own: Object.entries(h?.module?.parts ?? {}).filter(([, p]) => p.own).map(([k]) => k), q: Object.values(h?.module?.parts ?? {}).map((p) => p.q), drawn: B.R.arms.held.S.kind, prompt: B.R.prompt()}; });
    check('собран своими руками из своих слитков', made.kind === 'smg' && made.drawn === 'smg' && made.own.includes('body') && made.own.includes('barrel'), made);
    await forgeAll(LANE);
    const burst = await step('две очереди на 16 метров', (B) => {
      const to = B.in('works', [56.6, 1.42, -56.15]); B.aim(to);
      const a = B.burst(to, 0.5); B.go(0.4); B.aim(to, 0.2); const b = B.burst(to, 0.5);
      return {shots: [a, b], heat: +B.R.arms.held.S.heat.toFixed(2), series: B.series('m16'), left: B.R.st.arms.guns.smg.left};
    });
    await shot('burst');
    check('очередь: в секунду больше десяти выстрелов, больше половины в щите', burst.shots[0] >= 5 && burst.series.hits * 2 > burst.series.fired, burst);
    const hot = await step('длинная очередь перегревает ствол', (B) => {
      const to = B.in('works', [68.38, 1.4, -58.2]); B.M.input({Mouse2: false}); B.key('KeyR', 0.05); B.until(() => B.R.arms.held.S.reload === 0, 5, 'a full cell'); B.aim(to, 0.4); B.burst(to, 2.4);
      const stop = B.R.st.arms.guns.smg.hot_until - B.R.st.t, n = B.R.arms.held.S.fired; B.M.input({Mouse0: true}); B.go(0.3); B.M.input({Mouse0: false});
      const during = B.R.arms.held.S.fired - n; B.M.input({Mouse2: false}); B.go(2.6);
      return {stop: +stop.toFixed(2), during, cool: +B.R.arms.held.S.heat.toFixed(2)};
    });
    check('перегретый ствол молчит две секунды и остывает', hot.stop > 0 && hot.during === 0 && hot.cool < 0.6, hot);
    await step('к скупке', (B) => { const t = B.walk([62.6, 0, -31.3], 0.35); return {t, at: B.where().pos}; });
    const sale = await step('продать своё', (B) => {
      const was = B.money().wallet, id = B.hand().id, item = B.R.st.arms.sell.items.find((x) => x.id === id), r = B.press('works_arms', `sell:${id}`);
      B.go(0.3);
      return {price: item?.price, next: item?.next, q: item?.q, got: B.money().wallet - was, hand: B.hand()?.kind ?? null, note: r.note, said: r.said};
    });
    await shot('sold');
    const ore = await page.evaluate(() => { const R = window.__bot.R, buy = R.data.trade?.goods ?? {}; return {metal: buy.metal?.price ?? null}; });
    check('заплатили по качеству, следующий дешевле', sale.got === sale.price && sale.got > 60 && sale.next < sale.price && sale.hand === null, {...sale, ore});
    report.sale = sale;
    await honest('верстак');
  }

  if (await part('lane')) {
    await step('открытое стрельбище, винтовка', (B) => { B.jump('arms_lane'); return {hand: B.hand()?.kind, sling: B.R.st.person.sling?.kind ?? null}; });
    const scope = await step('прицел', (B) => { const to = B.in('works', [140.6, 1.9, -71]); B.aim(to, 1); return {zoom: B.R.arms.zoom, fov: +B.M.view.camera.fov.toFixed(1), prompt: B.R.prompt(), seen: B.R.arms.seen}; });
    await shot('scope');
    check('прицел приближает вшестеро', scope.zoom === 6 && scope.fov < 16, scope);
    check('в стекле метры до щита и что это', scope.seen?.name === 'щит' && Math.abs(scope.seen.dist - 150) < 3, scope);
    const early = await step('короткое нажатие не стреляет', (B) => { const n = B.count('carbine_fire'); B.key('Mouse0', 0.12); return {fired: B.count('carbine_fire') - n, say: B.say()}; });
    check('винтовка стреляет только заряженной', early.fired === 0, early);
    const far = await step('три выстрела на 150 метров', (B) => { const to = B.in('works', [140.6, 1.9, -71]); for (let i = 0; i < 3; i++) { B.aim(to, 1.3); B.shot(to, 0.75); } B.go(0.6); return {...B.series('l150'), left: B.R.st.arms.guns.rifle.left}; });
    check('винтовка попадает за 150 метров', far.hits >= 3, far);
    const load = await step('новая ячейка', (B) => {
      B.M.input({Mouse2: false}); B.go(0.3);
      const F = B.R.W.fight.data.fighter, was = F.spares, S = B.R.arms.held.S; B.key('KeyR', 0.05); B.go(0.9);
      const mid = {reload: +S.reload.toFixed(2), left: !!B.R.hands.rig.leftOn}; const t = B.until(() => S.reload === 0, 6, 'the cell'); B.go(0.2);
      return {mid, t, spares: was - B.R.W.fight.data.fighter.spares, left: B.R.st.arms.guns.rifle.left};
    });
    check('перезарядка видна: левая рука меняет ячейку', load.mid.reload > 0 && load.mid.left && load.spares === 1 && load.left > far.left, load);
    // Three long ones are the hand and the two mounts on the back: key 2 goes round them (ADR 0090).
    const round = await step('дробовик с крепления за спиной', (B) => {
      const back = () => { const p = B.R.st.person; return [p.sling?.kind ?? null, p.sling2?.kind ?? null]; }, was = back();
      let n = 0; for (; n < 4 && B.hand()?.kind !== 'shotgun'; n++) { B.key('Digit2'); B.go(1.4); }
      if (B.hand()?.kind !== 'shotgun') B.stop(`in the hand: ${JSON.stringify(B.hand()?.kind)} on the back: ${back()} ${B.say()}`);
      return {hand: B.hand().kind, presses: n, was, back: back()};
    });
    check('клавиша 2 меняет ствол в руке на висящий, ни один не пропал', round.was.includes('shotgun') && [round.hand, ...round.back].sort().join() === 'carbine,rifle,shotgun', round);
    const wide = await step('дробовик на 50 метров', (B) => { const to = B.in('works', [40.6, 1.6, -72.6]); B.aim(to, 0.8); B.shot(to); B.go(1); return B.series('l50'); });
    check('дробовик на 50 метров бесполезен', wide.hits <= 1, wide);
    await step('в зал', (B) => { B.M.input({Mouse2: false}); const t = B.walk([39.35, 0, -58.2], 0.3); return {t}; });
    const close = await step('дробовик на 8 метров', (B) => { const to = B.in('works', [48.6, 1.42, -59.75]), S = B.R.arms.held.S; B.aim(to, 0.8); B.shot(to); const pump = S.pump > 0; B.go(1.2); return {...B.series('m8'), pump}; });
    await shot('fan');
    check('дробовик на 8 метров кладёт весь веер, затвор передёрнут рукой', close.hits >= 6 && close.pump, close);
    await honest('стрельбище');
  }

  if (await part('armoury')) {
    await step('у стойки «Кордона»', (B) => { B.jump('arms_armoury'); const s = B.R.st.arms.shops.find((x) => x.id === 'armoury'); return {goods: s.goods.map((x) => `${x.name} ${x.price}`), shut: s.shut}; });
    const look = await step('взять, осмотреть, повесить обратно', (B) => {
      const was = B.money().wallet, a = B.use(B.R.arms.racks.pointOf('armoury', 1), 1.2), h = B.hand(), p = B.R.prompt();
      if (h?.kind !== 'rifle') B.stop(`in the hand: ${h?.kind} ${B.say()}`);
      const n = B.count('carbine_fire'); B.key('Mouse0', 0.7); const fired = B.count('carbine_fire') - n;
      const b = B.use(B.R.arms.racks.pointOf('armoury', 1), 1.2);
      return {a, p, b, fired, after: B.hand()?.kind ?? null, unpaid: Object.keys(B.R.st.arms.unpaid).length, spent: was - B.money().wallet};
    });
    check('осмотреть ничего не стоит, неоплаченное не стреляет', look.after === null && look.unpaid === 0 && look.spent === 0 && look.fired === 0, look);
    const buy = await step('взять дробовик и гранату, оплатить', (B) => {
      const was = B.money().wallet;
      B.use(B.R.arms.racks.pointOf('armoury', 2), 1.2); B.key('KeyG'); B.go(1.2);
      B.walk([18.1, 0, -30.4], 0.3); B.use(B.R.arms.racks.pointOf('armoury', 10), 1.2);
      const un = Object.values(B.R.st.arms.unpaid), sum = un.reduce((s, u) => s + u.price, 0);
      B.walk([16.6, 0, -26.3], 0.3);
      const r = B.press('garrison_arms', 'pay');
      return {things: un.map((u) => u.name), sum, spent: was - B.money().wallet, note: r.note, unpaid: Object.keys(B.R.st.arms.unpaid).length, owner: [B.hand(), B.R.st.person.sling].map((x) => x && [x.kind, x.owner ?? null])};
    });
    await shot('paid');
    check('оплачено ровно то, что взято', buy.things.length === 2 && buy.sum === buy.spent && buy.unpaid === 0, buy);
    const out1 = await step('за дверь с покупкой', (B) => { const f = B.g.frame, t = B.walk([9.6, 0, -36.9], 0.4); B.go(0.6); return {t, at: B.where().pos, crimes: B.R.st.law?.deeds?.length ?? 0, wanted: B.R.st.law?.wanted, rep: B.R.st.law?.rep, frame: f.id}; });
    check('купленное выносят свободно', !Object.values(out1.wanted ?? {}).some((v) => v > 0), out1);
    const theft = await step('ещё одну вынести без оплаты', (B) => {
      const n = (B.R.st.law?.deeds ?? []).length, rep = B.R.st.law?.rep?.garrison;
      B.walk([18.1, 0, -30.4], 0.3); if (B.hand()) { B.key('KeyG'); B.go(1); } if (B.hand()) { B.key('KeyX'); B.go(1); }
      B.use(B.R.arms.racks.pointOf('armoury', 3), 1.2); const h = B.hand()?.kind;
      B.walk([9.6, 0, -36.9], 0.4); B.go(1);
      const id = B.hand()?.id;
      return {h, stolen: B.hand()?.stolen ?? null, id, unpaid: Object.keys(B.R.st.arms.unpaid).length, deeds: (B.R.st.law?.deeds ?? []).length - n, rep: [rep, B.R.st.law?.rep?.garrison], wanted: B.R.st.law?.wanted, fines: B.R.st.law?.fines ?? null, visor: B.say()};
    });
    await shot('theft');
    check('без оплаты — кража: закон записал, имя упало', theft.h === 'smg' && theft.stolen === true && theft.rep[1] < theft.rep[0], theft);
    await honest('оружейная');
  }

  if (await part('market')) {
    const at = await step('чёрный рынок', (B) => { B.jump('arms_market'); const s = B.R.st.arms.shops.find((x) => x.id === 'black'); return {goods: s?.goods.map((x) => `${x.name} ${x.price}`), shut: s?.shut, hand: B.hand()?.kind ?? null, stolen: B.hand()?.stolen ?? null}; });
    const deal = await step('купить со стойки, продать своё', (B) => {
      if (B.hand()) { B.key('KeyG'); B.go(1); }
      const was = B.money().wallet; B.use(B.R.arms.racks.pointOf('black', 1), 1.2);
      const h = B.hand()?.kind; B.walk([-25.2, 0, -34.9], 0.3); const pay = B.press('raiders_arms', 'pay'), spent = was - B.money().wallet;
      const it = B.R.st.arms.sell.items.find((x) => x.id === B.hand().id), have = B.money().wallet; const s = B.press('raiders_arms', `sell:${it.id}`);
      return {h, spent, note: pay.note, price: it.price, got: B.money().wallet - have, list: B.R.st.arms.sell.items.map((x) => [x.name, x.price, x.stolen]), sold: s.note};
    });
    await shot('market');
    check('купленное продают дешевле, чем купили', deal.spent > deal.got && deal.got === deal.price, {at, deal});
    await honest('чёрный рынок');
  }

  if (await part('throw')) {
    await step('брошенное на стрельбище', (B) => { B.jump('arms_throw'); return {belt: (B.R.st.person.belt ?? []).map((x) => x?.kind), hand: B.hand()?.kind}; });
    const smoke = await step('дымовая на 14 метров', (B) => { const to = B.in('works', [4.2, 0.05, -71]), t = B.toss('Digit3', to); B.boom(); const c = B.R.st.arms.clouds[0]; B.go(2.4); return {...t, cloud: c && {r: c.r, off: +Math.hypot(...c.at.map((v, i) => v - to[i])).toFixed(1)}, seen: B.R.arms.throws.S.booms}; });
    await shot('smoke');
    check('дым встал там, где показала дуга', smoke.kind === 'smoke' && smoke.cloud?.off < 3.5, smoke);
    const stun = await step('светошумовая рядом: слепит самого', (B) => { const to = B.in('works', [-16.4, 0.05, -71]), t = B.toss('Digit5', to, {hold: 0.05, lift: -0.25}); B.boom(); B.go(0.1); const s = B.R.st.arms.stun; return {...t, stun: s && +(s.until - s.t0).toFixed(1), k: s && +s.k.toFixed(2)}; });
    await shot('flash');
    check('вспышка рядом слепит бросившего', stun.kind === 'stun' && stun.stun > 0.8, stun);
    const frag = await step('граната с придержанным запалом на 25 метров', (B) => { B.go(4); const h = B.whole(), to = B.in('works', [15.5, 0.05, -71]), t = B.toss('Digit4', to, {cook: 0.4, near: 3}), t0 = B.g.t; B.boom(); return {...t, s: +(B.g.t - t0).toFixed(1), health: [h, B.whole()]}; });
    await shot('frag');
    check('запал идёт от чеки, издали граната не ранит', frag.kind === 'frag' && frag.s < 3.7 && frag.health[1] === frag.health[0], frag);
    const near = await step('граната под ноги', (B) => { B.go(1); const h = B.whole(), to = B.in('works', [-11.6, 0.05, -71]), t = B.toss('Digit6', to, {hold: 0.05, lift: -0.4}); B.boom(7); B.go(0.1); return {...t, health: [h, B.whole()]}; });
    check('под ногами граната ранит самого', near.health[1] < near.health[0], near);
    await honest('броски');
  }
});
