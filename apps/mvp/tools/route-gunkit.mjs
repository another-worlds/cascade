// The bot of folding weapons and of the micro-bench: does with the keys and
// the gaze what a player does.
//
//   bench   the case out of the pack, put down and unfolded; a long rifle into
//           its clamps and apart, unit by unit, every unit into the pack; the
//           case folded and away; thirty metres on it is unfolded again, the
//           rifle goes together, is checked, taken and fired: the same rifle,
//           the same parts, quality and grams
//   fold    the submachine gun is folded, goes into the pack, comes out and is
//           unfolded by the trigger, then fires; the carbine is folded from the
//           hip, goes into the pack, key 2 draws it and it unfolds by itself
//
// Checks: nothing is copied or lost, a weapon that is folded, in parts or not
// checked does not fire, every accepted act was within the reach of the hands
// (BODY-2), the eyes never jumped (WORLD-2), no error on the page.
//
// Usage: node apps/mvp/tools/route-gunkit.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=bench,fold]
import {argsOf, createBot} from './road-bot.mjs';

const {build, out, opt} = argsOf('usage: node tools/route-gunkit.mjs BUILD_DIR OUT_DIR [--only=bench,fold] [--node]');
const want = (k) => !opt.only || opt.only.split(',').includes(k);
const {run, step, check, shot, fresh} = await createBot({build, out, opt, name: 'gunkit'});

/* eslint-disable no-undef */
/** In the page: what this bot adds to the hands of road-bot.mjs. */
function installGunkit() {
  const B = window.__bot, {M, g, R} = B, go = B.go, K = () => R.gunkit.bench, H = R.hands;
  const p = () => R.st.person, all = () => [p().hand, p().hands, p().sling, p().sling2, p().hip, ...(p().belt ?? []), ...(p().back?.items ?? []), ...(p().world ?? []), ...Object.values(R.st.gunkit.benches).map((b) => b.gun)].filter(Boolean);
  Object.assign(B, {
    jump: (id) => { M.input({Mouse0: false, Mouse2: false, KeyE: false}); const r = M.debug.jump(id); go(1); return r; },
    hand: () => p().hand ?? null, all,
    grams: () => all().filter((d) => d.kind === 'part' || R.data.forge.weapons[d.kind]).reduce((s, d) => s + d.g, 0),
    gun: () => all().find((d) => d.kind === 'rifle'),
    say: () => JSON.stringify(M.visorLines?.() ?? null),
    pack: () => (p().back?.items ?? []).map((d) => d.kind + (d.module?.part ? `:${d.module.part}` : d.module?.piece ? `:${d.module.piece}` : '')),
    room: () => ({vol: p().vol, max: p().vol_max}),
    /** A thing of the open pack into the hand, by the dot. */
    out: (kind) => {
      B.key('KeyI'); B.until(() => H.pack.st.phase === 'on', 4, 'the pack opens');
      const e = H.store.placed.find((x) => x.kind === kind); if (!e) B.stop(`no ${kind} in the pack: ${B.pack()}`);
      // Something may lie over its middle: any piece of its top that is seen will do.
      const k = [0, 0.4, -0.4, 0.8, -0.8, 0.94, -0.94], at = k.flatMap((x) => k.map((z) => [x, z])).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
      const seen = at.some(([x, z]) => { const v = e.group.position.clone().set(e.size[0] / 2 * x, e.size[1], e.size[2] / 2 * z).applyQuaternion(e.q); B.eyes([e.sys[0] + v.x, e.sys[1] + v.y, e.sys[2] + v.z]); return H.focus?.e?.id === e.id; });
      if (!seen) B.stop(`${kind} is not to be seen in the pack: ${B.pack()}`);
      const said = R.prompt(); B.key('KeyE'); B.until(() => B.hand()?.kind === kind, 4, `${kind} in the hand (${B.say()})`); go(0.5);
      B.key('KeyI'); B.until(() => !H.pack.on, 4, 'the pack shuts'); go(0.5);
      return said;
    },
    calm: () => B.until(() => !H.rig.cur && !K().job && !K().knee.moving, 8, `the hands are still busy (${H.rig.cur?.clip})`),
    /** The eyes on a place of the bench until the dot says it is that. */
    at: (what, slot) => {
      const t = K().targets().find((x) => x.what === what && (!slot || x.slot === slot));
      if (!t) B.stop(`no place ${what} ${slot ?? ''}: ${K().targets().map((x) => x.what + ':' + (x.slot ?? '')).join(', ')} ${B.say()}`);
      B.eyes(t.p); B.eyes((K().targets().find((x) => x.what === what && (!slot || x.slot === slot)) ?? t).p);
      // Another unit may lie over its middle: the eyes go along the weapon until it is seen.
      const on = () => H.focus?.what === what && (!slot || H.focus.slot === slot);
      if (K().S.gun) for (let i = 0; i < 170 && !on(); i++) B.eyes(K().sysOf(K().onCase([0, 0.05 - 0.032 * Math.floor(i / 34), 0.14 - 0.015 * (i % 34)])));
      const f = H.focus; if (!on()) B.stop(`the dot is on ${f?.kind}:${f?.what}:${f?.slot}, not on ${what}:${slot}`);
      return R.prompt();
    },
    /** E held on it until the hands are done. */
    hold: (what, slot, done, max = 6) => {
      const said = B.at(what, slot); M.input({KeyE: true}); const t0 = g.t;
      while (!done() && g.t - t0 < max) go(0.05);
      const mid = +(g.t - t0).toFixed(2), ok = done(); M.input({KeyE: false}); go(0.1); B.calm();
      if (!ok) B.stop(`${what} ${slot ?? ''} did not end: ${B.say()} ${JSON.stringify(R.log.slice(-3))}`);
      return {said, s: mid};
    },
    /** A trigger of `hold` seconds: how many shots left (the carbine's own are counted by its cell, work/fight.mjs). */
    fire: (hold = 0.05) => { const n = () => R.log.filter((x) => x.kind === 'carbine_fire' && x.ok).length - Math.floor((R.W.fight.data?.fighter?.battery ?? 0) / (R.st.forge?.gun?.cost ?? 1)), a = n(); M.input({Mouse0: true}); go(hold); M.input({Mouse0: false}); go(0.3); return n() - a; },
    /** Key 2 until this one is in the hand. */
    two: (kind) => { let n = 0; for (; n < 4 && B.hand()?.kind !== kind; n++) { B.key('Digit2'); go(1.2); B.calm(); } if (B.hand()?.kind !== kind) B.stop(`key 2 does not give ${kind}: ${B.hand()?.kind} ${B.say()}`); return n; },
    end: () => { go(0.4); return {reach: B.reach(), jumps: g.checks?.world2Body ?? null, sum: JSON.parse(M.core.state()).money_sum}; },
  });
  return Object.keys(B).length;
}
/* eslint-enable no-undef */

await run(async (first) => {
  let page = first, parts = 0;
  const part = async (name) => { if (!want(name)) return false; if (parts++) page = await fresh(); await page.evaluate(installGunkit); return true; };
  const honest = async (what) => { const e = await step(`${what}: счёт`, (B) => B.end()); check(`${what}: руки не длиннее рук, глаза не прыгали, деньги сходятся`, e.reach.length === 0 && !e.jumps && e.sum === 0, e); };

  if (await part('bench')) {
    const a = await step('старт: винтовка в руке, верстак в рюкзаке', (B) => { B.jump('gunkit'); const d = B.gun(); return {hand: B.hand()?.kind, pack: B.pack(), room: B.room(), id: d.id, g: d.g, grams: B.grams(), parts: d.module?.parts ?? null, q: d.quality, cm: d.cm}; });
    check('на старте винтовка в руке, верстак в рюкзаке', a.hand === 'rifle' && a.pack.includes('microbench'), a);
    await step('винтовку за спину, верстак из рюкзака', (B) => { B.key('KeyG'); B.calm(); const said = B.out('microbench'); return {said, sling: [B.R.st.person.sling?.kind, B.R.st.person.sling2?.kind], hand: B.hand()?.kind}; });
    const open = await step('F: поставить и разложить', (B) => {
      const f = B.g.frame, b = B.g.body, y = b.yaw; B.eyes(f.toSys([b.pos[0] - Math.sin(y) * 1.1, b.pos[1], b.pos[2] - Math.cos(y) * 1.1])); const said = B.R.prompt();
      B.key('KeyF'); const t = B.until(() => B.R.gunkit.bench.S.k >= 1, 8, `the case opens (${B.say()})`); B.calm();
      return {said, t, knee: B.R.gunkit.bench.knee.on, next: B.R.gunkit.bench.next()};
    });
    check('верстак разложен, игрок на колене', open.knee && open.next.do === 'clamp', open);
    await shot('open');
    const cl = await step('винтовка в зажимы', (B) => { const said = B.at('clamps'); B.key('KeyE'); const t = B.until(() => !!B.R.gunkit.bench.S.gun, 6, `in the clamps (${B.say()})`); B.calm(); return {said, t, next: B.R.gunkit.bench.next(), units: B.R.gunkit.bench.units().map((u) => u.slot)}; });
    check('винтовка в зажимах, просит снять ячейку', cl.next.do === 'off' && cl.next.unit === 'cell', cl);
    await shot('clamped');
    const early = await step('отпустить E раньше: узел остаётся', (B) => { B.at('unit', 'cell'); B.M.input({KeyE: true}); B.go(0.45); B.M.input({KeyE: false}); B.calm(); return {cell: B.R.gunkit.bench.units().some((u) => u.slot === 'cell'), hand: B.hand()?.kind ?? null}; });
    check('отпущенный раньше узел остался на месте', early.cell && !early.hand, early);
    const off = [];
    for (let i = 0; i < 6; i++) {
      const r = await step(`снять узел ${i + 1}`, (B) => {
        const K = B.R.gunkit.bench, n = K.next(); if (n.do !== 'off') return {end: n, cm: K.S.gun.cm};
        const h = B.hold('unit', n.unit, () => !K.units().some((u) => u.slot === n.unit)); const d = B.hand(); B.key('KeyG'); B.calm();
        return {unit: n.unit, ...h, got: d?.name, g: d?.g, q: d?.quality, pack: B.pack(), room: B.room(), cm: K.S.gun.cm};
      });
      if (r.end) { off.end = r; break; }
      off.push(r);
      if (i === 1) await shot('half');
    }
    check('винтовка разобрана на узлы и влезает в рюкзак', off.end?.end.do === 'take' && off.end.cm <= 56 && off.length >= 3, {n: off.length, end: off.end});
    const body = await step('корпус в рюкзак', (B) => { B.at('body'); B.key('KeyE'); B.until(() => B.hand()?.kind === 'rifle', 5, `the body in the hand (${B.say()})`); B.calm(); const d = B.hand(), shots = B.fire(1.2); B.key('KeyG'); B.calm(); return {id: d.id, cm: d.cm, shots, pack: B.pack(), room: B.room(), grams: B.grams()}; });
    check('в разборе не стреляет, корпус в рюкзаке', body.shots === 0 && body.pack.includes('rifle'), body);
    check('граммы те же', body.grams === a.grams, {was: a.grams, now: body.grams});
    const away = await step('сложить верстак и убрать', (B) => { const K = B.R.gunkit.bench; B.eyes(K.sysOf([0, 0.3, -0.24])); const lid = B.R.prompt(); B.key('KeyF'); B.until(() => K.S.k <= 0 || !K.S.id, 6, 'the case shuts'); B.calm(); const e = B.R.hands.store.list.find((x) => x.kind === 'microbench'); B.eyes(e.mid ?? [e.sys[0], e.sys[1], e.sys[2]]); const said = B.R.prompt(); B.key('KeyE'); B.until(() => B.hand()?.kind === 'microbench', 4, `the case in the hand (${B.say()})`); B.calm(); B.key('KeyG'); B.calm(); return {lid, said, pack: B.pack(), room: B.room(), hand: B.hand()?.kind ?? null}; });
    check('всё в рюкзаке: верстак и винтовка в разборе', !away.hand && away.pack.includes('microbench') && away.pack.includes('rifle'), away);
    await step('тридцать метров в сторону', (B) => { const p = B.g.body.pos; const t = B.walk([p[0] - 16, p[1], p[2] - 24], 1.2); return {t}; });
    await step('верстак снова разложен', (B) => {
      B.out('microbench'); const f = B.g.frame, b = B.g.body, y = b.yaw; B.eyes(f.toSys([b.pos[0] - Math.sin(y) * 1.1, b.pos[1], b.pos[2] - Math.cos(y) * 1.1]));
      B.key('KeyF'); B.until(() => B.R.gunkit.bench.S.k >= 1, 8, 'the case opens'); B.calm();
      const said = B.at('clamps'); B.key('KeyE'); B.until(() => !!B.R.gunkit.bench.S.gun, 6, `the body in the clamps (${B.say()})`); B.calm();
      return {said, next: B.R.gunkit.bench.next()};
    });
    const on = [];
    for (let i = 0; i < 7; i++) {
      const r = await step(`поставить узел ${i + 1}`, (B) => { const K = B.R.gunkit.bench, n = K.next(); if (n.do !== 'on') return {end: n}; const h = B.hold('seat', n.unit, () => K.units().some((u) => u.slot === n.unit), 8); return {unit: n.unit, ...h, cm: K.S.gun.cm}; });
      if (r.end) { on.end = r.end; break; }
      on.push(r);
      if (i === 1) await shot('on');
    }
    check('винтовка собрана, просит проверку', on.end?.do === 'check' && on.length === off.length, {on, end: on.end});
    const done = await step('проверка и выстрел', (B) => {
      const K = B.R.gunkit.bench; B.at('body'); B.key('KeyE'); const refused = !B.hand();
      const h = B.hold('test', null, () => !K.S.gun.module.loose); const tap = B.at('unit', 'barrel'); B.key('KeyE'); B.until(() => B.hand()?.kind === 'rifle', 5, `the rifle in the hand (${B.say()})`); B.calm();
      B.key('KeyC'); B.calm(); B.go(1.2); const d = B.hand(), shots = B.fire(1.4);
      return {refused, ...h, tap, id: d.id, g: d.g, q: d.quality, cm: d.cm, parts: d.module.parts, off: d.module.off ?? null, shots, knee: K.knee.on, last: B.R.log.at(-1)};
    });
    check('без проверки из зажимов не взять; после неё стреляет', done.refused && done.shots === 1, done);
    check('это та же винтовка: номер, граммы, качество, длина', done.id === a.id && done.g === a.g && done.q === a.q && done.cm === a.cm && !done.off, {a, done});
    check('узлы те же', !a.parts || Object.keys(a.parts).every((s) => a.parts[s].id === done.parts[s]?.id && a.parts[s].q === done.parts[s].q), {was: a.parts, now: done.parts});
    await honest('верстак');
  }

  if (await part('fold')) {
    const a = await step('старт: «Оса» в руке', (B) => { B.jump('gunkit_fold'); const d = B.hand(); return {kind: d?.kind, cm: d?.cm, folded: !!d?.folded, sling: B.R.st.person.sling?.kind, room: B.room()}; });
    check('пистолет-пулемёт в руке', a.kind === 'smg' && !a.folded, a);
    const f = await step('F: сложить', (B) => { B.go(0.6); B.key('KeyF'); const mid = {}; B.go(0.7); mid.say = B.R.prompt(); const n = B.fire(0.05); const t = B.until(() => B.hand()?.folded, 3, 'folded'); B.calm(); B.go(0.4); const d = B.hand(); return {t, ...mid, shots: n, cm: d.cm, fold: B.R.gunkit.fold.A.id}; });
    check('сложен за полторы секунды, короче 56 см, на ходу не стреляет', f.cm <= 56 && f.shots === 0 && !f.fold, f);
    const g = await step('в рюкзак и обратно', (B) => { B.key('KeyG'); B.calm(); const pack = B.pack(); B.key('KeyQ'); B.until(() => B.hand()?.kind === 'smg', 3, `out again (${B.say()})`); B.calm(); return {pack, folded: B.hand().folded}; });
    check('сложенный лежит в рюкзаке', g.pack.includes('smg') && g.folded, g);
    const u = await step('спуск раскладывает, потом стреляет', (B) => { B.go(0.2); const first = B.fire(0.05); B.until(() => !B.hand()?.folded, 3, 'unfolded'); B.calm(); B.go(0.8); const shots = B.fire(0.35); return {first, shots, cm: B.hand().cm}; });
    check('первое нажатие раскладывает, второе стреляет', u.first === 0 && u.shots > 0 && u.cm === a.cm, u);
    const c = await step('клавиша 2: карабин в руке, выстрел', (B) => { B.key('KeyG'); B.calm(); const n = B.two('carbine'); B.until(() => B.R.W.tool === 'carbine', 3, `the carbine is up (${B.say()})`); B.go(0.8); const d = B.hand(), shots = B.fire(0.05); return {n, id: d.id, g: d.g, cm: d.cm, shots}; });
    check('карабин целый и стреляет', c.shots > 0 && c.cm > 56, c);
    const cf = await step('F: сложить карабин', (B) => { B.go(1.2); B.key('KeyF'); B.go(0.8); const say = B.R.prompt(), n = B.fire(0.05), t = B.until(() => B.hand()?.folded, 3, 'folded'); B.calm(); B.go(0.5); const d = B.hand(); return {t, say, shots: n, cm: d.cm, fold: B.R.gunkit.fold.A.id, tool: B.R.W.tool}; });
    check('карабин сложен: короче 56 см, на ходу и сложенный не стреляет', cf.cm <= 56 && cf.shots === 0 && !cf.fold && cf.tool !== 'carbine', cf);
    const cp = await step('в рюкзак; клавиша 2 достаёт и раскладывает; выстрел', (B) => {
      B.key('KeyG'); B.calm(); const pack = B.pack(), room = B.room(), n = B.two('carbine'), t = B.until(() => !B.hand()?.folded && B.R.W.tool === 'carbine', 4, `unfolded by itself (${B.say()})`); B.calm(); B.go(0.8);
      const d = B.hand(), shots = B.fire(0.05); return {pack, room, n, t, shots, id: d.id, g: d.g, cm: d.cm};
    });
    check('карабин лежал в рюкзаке, разложился сам и стреляет, тот же', cp.pack.includes('carbine') && cp.shots > 0 && cp.id === c.id && cp.g === c.g && cp.cm === c.cm, cp);
    await honest('складное');
  }
});
