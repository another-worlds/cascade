// The bot of the repair by hand (ADR 0097): a rover whose dashboard shows a
// code, from the driver's seat and back into it, with the keys, the gaze and
// the mouse of a player.
//
//   drive   the code on the dashboard, a finger on it, the case from between the
//           seats, out with it and up beside the machine; E without the mouse
//           moves nothing; the question of the program, the wing open, the two
//           probes; the dead unit out, a spare in; all shut, the power on, the
//           machine tests itself; the case back to its place in the cab; the
//           dashboard is well
//   cab     from the seat: a weapon off the ceiling and back, a drink from the
//           bottle while the other hand steers, the screens and the toggles
//           under a finger, the parking brake, the same from the other seat
//   mouse   the right button lets the dot go over a still picture: the machine
//           and the laptop are both whole in it, the whole repair is made so
//   free    the machine opens and shuts whenever one wants, the program does not have to agree;
//           with the switch `hints.unit` off the program does not name the unit
//   order   the works' order for a customer's rover with a broken wheel: the
//           case out of that rover's cab, the tape for a while, then the unit
//           in exchange for the spares in the nests, the order is done
//   walk    down at a machine, a probe in the hand: W A S D move the body and do
//           not end the work, along the vehicle one comes to the next machine,
//           walking away ends it, C stands up
//   car     the case on the vehicle itself, without its tripod: the outline
//           shows it, R switches, the machine is mended from there, the vehicle
//           does not drive off with it; on its tripod where that stands
//   reach   every socket, handle and unit of every machine in every state is
//           what the dot is on when one looks at it (--cars, --machines)
//   each    every machine of every vehicle is broken once and mended by the
//           moves that the laptop asks for, a cause that the seed gives; the
//           first one of a vehicle ends with the case back in its cab.
//           --cars=rover,apc --machines=battery,gun narrow it
//
// A handle is led the way the visor's arrow shows, one of eight, as a player
// does; nothing but the input moves the hands.
//
// Checks: every accepted act was within the reach of the hands (BODY-2), the
// eyes never jumped (WORLD-2), the money's sum, no error on the page.
//
// Usage: node apps/mvp/tools/route-diag.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=drive,cab,mouse,free,order,walk,car,bay,reach,each]
import {argsOf, createBot} from './road-bot.mjs';

const {build, out, opt} = argsOf('usage: node tools/route-diag.mjs BUILD_DIR OUT_DIR [--only=drive,free] [--node]');
const want = (k) => !opt.only || opt.only.split(',').includes(k);
const {run, step, check, shot, fresh} = await createBot({build, out, opt, name: 'diag'});

/* eslint-disable no-undef */
/** In the page: what this bot adds to the hands of road-bot.mjs. */
function installDiag() {
  const B = window.__bot, {M, G, g, R} = B, go = B.go, H = B.H = R.hands, V = B.V = R.vehicles, E = () => R.diag.engine;
  const p = () => R.st.person, WAY = {'→': [1, 0], '↗': [0.71, 0.71], '↑': [0, 1], '↖': [-0.71, 0.71], '←': [-1, 0], '↙': [-0.71, -0.71], '↓': [0, -1], '↘': [0.71, -0.71]};
  Object.assign(B, {
    /** How far out the machine and the case reach on the picture: 1 is its edge. */
    edge: () => { R.view.camera.fov = (g.fovBase ?? 75) + (g.fovAdd ?? 0); /* nothing is drawn in Node */ const x = B.x(), K = E().kits, k = [...K.all.values()][0], c = V.byId(x.car), q = []; for (const p of x.whole) q.push(R.free.onView(V.toSys(c.id, p))); for (const p of k.whole) q.push(R.free.onView(K.sys(k, p))); return q.some((w) => !w) ? [9, 9] : [0, 1].map((i) => +Math.max(...q.map((w) => Math.abs(w[i]))).toFixed(3)); },
    jump: (id) => { const r = M.debug.jump(id); if (!r) B.stop(`no start ${id}`); go(0.5); B.car = r.result.car; B.id = `${r.result.car}/${r.result.part ?? 'cooler'}`; return r.result; },
    x: () => E().all.get(B.id), r: () => { R.refresh(); return E().stateOf(B.x()); },
    hand: () => p().hand ?? p().hands ?? null,
    say: () => JSON.stringify(M.visorLines?.() ?? null),
    /** The vehicles are drawn once: their screens, the hands on the wheel. */
    see: () => { const e = G.camera(); V.draw(e.eye, e.q, 0.02); },
    /** What the vehicle's own screen was told to show last. */
    dash: () => { const c = V.byId(B.car), d = c.m.dash; if (!d.told) { const was = d.draw; d.draw = (s, ...a) => { d.told = s; return was.call(d, s, ...a); }; } go(0.3); B.see(); const s = d.told; return {warn: s?.warn, good: s?.good, note: s?.note}; },
    calm: (s = 8) => B.until(() => !H.rig.cur && !E().knee.moving && !(E().hold && E().act), s, `the hands are still busy (${H.rig.cur?.name ?? H.rig.cur?.id})`, B.see),
    /** A point of the vehicle in the system frame, or where one stands beside it. */
    point: (q) => V.toSys(B.car, q), stand: (q, near = 0.5) => B.walk(g.frame.toLocal(V.toSys(B.car, q)), near),
    /** The eyes on a point, E pressed when the dot says what is wanted. */
    tap: (at, what, ok) => {
      B.eyes(at()); B.eyes(at());
      const said = R.prompt(), l = E().look, f = H.focus, on = l ? l.what : f ? `${f.kind}:${f.id ?? f.e?.kind}` : null;
      if (!ok(l, f)) B.stop(`the dot is on ${on}, not on ${what}; ${JSON.stringify(said)}`);
      B.key('KeyE'); go(0.1);
      return said;
    },
    /** E held and the mouse the way of the arrow until the motion is made (`stop`: let go at this share). */
    lead: (at, o = {}) => {
      B.eyes(at()); B.eyes(at());
      const said = R.prompt(); if (!E().look?.grip && E().look?.what !== 'tape') B.stop(`nothing to lead: ${E().look?.what} ${B.say()}`);
      M.input({KeyE: true}); go(0.05);
      const t0 = g.t; let line = null, top = 0, turns = 0;
      for (let i = 0; i < 700 && E().act; i++) {
        const w = R.prompt(), a = WAY[w?.[1]?.[0]]; line ??= w; top = Math.max(top, E().act.p);
        if (o.stop && top >= o.stop) break;
        if (a && !o.still) M.input({dx: a[0] * 9, dy: -a[1] * 9});
        if (o.still && g.t - t0 > o.still) break;
        turns++; M.advance(1 / 60);
      }
      M.input({KeyE: false}); go(0.12);
      return {said, line, s: +(g.t - t0).toFixed(1), top: +top.toFixed(2), turns};
    },
    /** One move that the machine asks for next. */
    move: () => {
      const L = E(), q = L.next(B.id), x = B.x(), r = B.r(), K = L.kits, k = q.kit && K.get(q.kit), at = () => L.next(B.id)?.p ?? q.p;
      const was = JSON.stringify([r.steps, r.bolts, r.units, r.live, r.a, r.b, r.eye]), out = {what: q.what, say: q.say};
      switch (q.what) {
        case 'none': return {...out, over: true};
        case 'wait': go(0.5); return out;
        case 'answer': {
          const f = x.S.flow, want = R.data.diag.codes[x.kind].ask.answers.reduce((a, c) => (Math.abs(c.flow - f) < Math.abs(a.flow - f) ? c : a)).id, b = k.screen.buttons.find((y) => y.id === `answer:${want}`);
          if (!b) B.stop(`no button ${want}: ${k.screen.buttons.map((y) => y.id)}`);
          B.tap(() => K.sys(k, K.at.screen(b.x + b.w / 2, b.y + b.h / 2)), b.id, (l) => l?.button === b.id); out.eye = want; break;
        }
        case 'probe':
          if (q.hold !== 'probe') { out.took = B.tap(at, `probe ${q.which}`, (l) => l?.what === 'probe' && l.which === q.which); go(0.5); }
          out.put = B.tap(at, `socket ${q.which}`, (l) => l?.what === 'socket' && l.which === q.which); B.until(() => B.r()[q.which] != null, 3, `the probe reads (${B.say()})`); out.value = B.r()[q.which]; break;
        case 'spare': out.took = B.tap(at, 'a spare', (l) => l?.what === 'spare' && l.unit === q.unit); go(0.5); if (L.hold?.what !== 'unit') B.stop(`no spare in the hand ${B.say()}`); return out;
        case 'fill': out.took = B.tap(at, 'a nest', (l) => l?.what === 'fill' && l.unit === q.unit); go(0.3); if (L.next(B.id)?.what !== 'spare') B.stop(`the nest is not filled ${B.say()} ${JSON.stringify(R.log.at(-1))}`); return out;
        case 'tray': B.tap(at, 'the tray', (l) => l?.what === 'tray'); go(0.4); if (L.hold) B.stop('still in the hand'); return out;
        case 'old': B.tap(at, 'the old one', (l) => l?.what === 'old'); go(0.4); return out;
        default: Object.assign(out, B.lead(at));
      }
      if (JSON.stringify([B.r().steps, B.r().bolts, B.r().units, B.r().live, B.r().a, B.r().b, B.r().eye]) === was) B.stop(`${q.what} ${q.say}: nothing came of it; ${JSON.stringify(out)} ${JSON.stringify(R.log.at(-1))} look ${L.look?.what} ${B.say()}`);
      go(0.25);
      return out;
    },
    /** No drawing of the machine hangs apart from it: every piece, seen from the machine's middle. */
    far: () => { const x = B.x(), q = [], O = x.root.position.clone().set(0, 0, 0), c = x.root.localToWorld(O.clone()); x.root.updateMatrixWorld(true); x.root.traverse((m) => { if (!m.isMesh || !m.visible) return; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld); q.push([+b.getCenter(O.clone()).distanceTo(c).toFixed(2), m.name || m.geometry.type]); }); return q.sort((a, b) => b[0] - a[0]).slice(0, 3); },
    /** What the hands in the cab are at: a place of it, a part of the dash. */
    hold: (h) => () => { const e = H.store.placed.find((x) => x.tag === `cab:${B.car}` && x.take?.[1].hold === h); return e ? e.mid ?? e.sys : R.cabin.at(B.car, h); },
    take: (h, kind) => { const said = B.tap(B.hold(h), h, (l, f) => f?.kind === 'thing' && f.e.kind === kind); B.until(() => B.hand()?.kind === kind, 4, `${kind} in the hand (${B.say()})`, B.see); B.calm(); return said; },
    place: (h) => { const said = B.tap(B.hold(h), h, (l, f) => f?.kind === 'hold' && f.id.endsWith(`:${h}`)); B.until(() => !B.hand(), 4, `${h}: out of the hand (${B.say()})`, B.see); B.calm(); return said; },
    touch: (what) => { const at = () => R.cabin.spot(B.car, what) ?? B.stop(`${what} is not on the dash`), said = B.tap(at, what, (l, f) => f?.kind === 'dash' && f.id.endsWith(`:${what}`)); B.calm(); go(0.3); B.see(); return said; },
    /** How firmly each hand has the yoke, 0 to 1, when the arms are drawn. */
    wheel: () => { for (let i = 0; i < 20; i++) { const e = G.camera(); V.draw(e.eye, e.q, 0.05); H.draw(e.eye, e.q, 0.05); } return [H.rig.L, H.rig.R].map((a) => a.brace?.k ?? 0); },
    /** Every socket, handle, valve and unit in every state of the open machine: is it what the dot is on? */
    reachAll: () => {
      const L = E(), x = B.x(), out = [], act = (k, a) => R.act(k, {id: x.id, ...a}, null, 9, {quiet: true}); let n = 0;
      B.tap(() => L.middle(x), 'the machine', (l) => !!l); B.until(() => L.knee.ready, 4, 'on the knee'); go(0.3);
      const see = (name, at, ok) => { B.eyes(at()); B.eyes(at()); go(0.05); n++; const l = L.look; if (!ok(l)) out.push(`${name} → ${l ? `${l.what} ${l.which ?? l.j ?? l.unit ?? ''}` : 'nothing'}`); };
      const G = x.rig.B.grip, deep = (k) => x.groups.slice(0, k).reduce((a, q) => a + q.n, 0), kit = [...L.kits.all.values()][0];
      for (let k = 0; k <= x.M.length; k++) {
        const st = `${k}/${x.M.length}`; go(0.8);
        for (const w of ['a', 'b']) if (k >= deep(x.node.reads[w])) { L.loose.pickProbe(x, w, kit); go(0.5); see(`${st} socket ${w}`, () => L.markSys(x, G[w]), (l) => l?.what === 'socket' && l.which === w); L.loose.back(true); go(0.4); }
        if (k < x.M.length) see(`${st} open ${x.M[k].step.id}`, () => L.markSys(x, G.steps[k]), (l) => l?.what === 'step' && l.j === k);
        see(`${st} power`, () => L.markSys(x, G.power), (l) => l?.what === 'power');
        for (const u of x.m.units) if (k >= deep(x.node.units[u.id].open)) see(`${st} unit ${u.id}`, () => L.markSys(x, x.rig.B.units[u.id].hold), (l) => ['pull', 'held', 'lock'].includes(l?.what));
        if (k < x.M.length) { const s = x.M[k].step, live = B.r().live; if ((s.power === 'off' && live) || (s.power === 'on' && !live)) act('forge_repair_power', {on: !live}); const v = act('forge_repair_step', {step: s.id}); if (!v.ok) out.push(`${st} ${s.id} does not open: ${v.reason}`); R.refresh(); x.went = 'step'; }
      }
      return {n, out};
    },
    /** The case is folded and taken in the hand. */
    packUp: () => {
      const L = E(), K = L.kits, k = [...K.all.values()][0], id = k.id, e = () => H.store.get(id);
      B.eyes(K.sys(k, K.at.body())); const said = R.prompt(); B.key('KeyF'); B.until(() => !K.all.size, 6, `the case is down (${B.say()})`); B.calm();
      if (L.knee.on) { B.key('KeyC'); B.until(() => !L.knee.on, 3, 'up'); }
      B.tap(() => e().mid ?? e().sys, 'the case', (l, f) => f?.e?.kind === 'diagkit'); B.until(() => B.hand()?.kind === 'diagkit', 5, `the case in the hand (${B.say()})`); B.calm(); return {said};
    },
    halt: () => { M.input({Space: true}); B.until(() => Math.abs(V.byId(B.car).v) < 0.05, 12, 'the vehicle stands'); go(0.5); M.input({Space: false}); },
    cab: () => R.st.cabin.cars[B.car], my: () => V.byId(B.car),
    reach: () => R.log.filter((x) => x.ok && x.d != null && x.d > x.reach + 0.02).slice(0, 5),
    end: () => { go(0.4); return {reach: B.reach(), jumps: g.checks?.world2Body ?? null, sum: JSON.parse(M.core.state()).money_sum}; },
  });
  return Object.keys(B).length;
}
/* eslint-enable no-undef */

await run(async (first) => {
  let page = first, parts = 0;
  const part = async (name) => { if (!want(name)) return false; if (parts++) page = await fresh(); await page.evaluate(installDiag); return true; };
  const honest = async (what) => { const e = await step(`${what}: счёт`, (B) => B.end()); check(`${what}: руки не длиннее рук, глаза не прыгали, деньги сходятся`, e.reach.length === 0 && !e.jumps && e.sum === 0, e); };

  if (await part('drive')) {
    const a = await step('за рулём', (B) => { const r = B.jump('diag_drive'); return {r, dash: B.dash()}; });
    check('на приборах код О-21 и что делать', a.dash.warn?.some((w) => w.includes('О-21')) && a.dash.warn.some((w) => w.includes('кейс')), a);
    await shot('seat');
    const page = await step('палец на код: подробно на малом экране', (B) => { const said = B.touch('main:warn'); return {said, page: B.my().told.page}; });
    check('малый экран говорит об узле: код, где он, что делать', page.page?.id === 'cooler' && page.page.code === 'О-21' && page.page.lines.some((l) => l.includes('борт')) && page.page.lines.some((l) => l.includes('кейс')), page);
    await shot('page');
    const kit = await step('кейс в руку, не вставая', (B) => ({said: B.take('dock', 'diagkit'), prompt: B.R.prompt(), dock: B.cab().dock, note: (B.go(0.4), B.my().told.note)}));
    check('кейс взят с места между сиденьями', kit.dock === null, kit);
    await shot('kit-in-cab');
    await step('выйти с кейсом', (B) => { const at = B.out(); B.calm(); return {at, hand: B.hand()?.kind}; });
    await shot('kit-in-hand');
    const up = await step('кейс рядом с узлом', (B) => {
      B.stand([-2.05, 0, 0.72], 0.35);
      const said = B.tap(() => B.R.diag.engine.middle(B.x()), 'the machine', (l) => l?.what === 'stand'), K = B.R.diag.kits; const t = B.until(() => [...K.all.values()].some((k) => k.k >= 1), 8, `the case is up (${B.say()})`); B.calm();
      const k = [...K.all.values()][0]; return {said, t, near: !!B.R.diag.engine.next(B.id).kit, foot: +(B.g.frame.toLocal(k.e.sys)[1]).toFixed(2), left: B.cab().dock};
    });
    check('кейс раскрыт у узла, провода достают', up.near && up.left === null, {kit, up});
    await shot('unfolded');
    const knee = await step('присесть к узлу', (B) => { const said = B.tap(() => B.R.diag.engine.middle(B.x()), 'the machine', (l) => !!l); B.until(() => B.R.diag.engine.knee.ready, 4, `on the knee (${B.say()})`); B.go(0.4); return {said, far: B.far(), next: B.R.diag.engine.next(B.id).what}; });
    check('узел цел в одной форме: ничего не висит отдельно от него', knee.far[0][0] < 0.5, knee);
    await shot('knee');
    const still = await step('E без мыши ничего не чинит', (B) => { const w = JSON.stringify([B.r().steps, B.r().live]), G = B.x().rig.B.grip, r = B.lead(() => B.R.diag.engine.markSys(B.x(), G.power), {still: 4}), half = B.lead(() => B.R.diag.engine.markSys(B.x(), G.power), {stop: 0.4}); B.go(0.6); return {same: JSON.stringify([B.r().steps, B.r().live]) === w, r, half, back: +B.x().S.on.toFixed(2)}; });
    check('E без мыши не двигает ничего, отпущенная ручка возвращается', still.same && still.r.top < 0.05 && still.half.top >= 0.4 && still.back > 0.95, still);
    const moves = [];
    for (let i = 0; i < 40; i++) {
      const m = await step(`ход ${i + 1}`, (B) => B.move());
      if (m.over) break;
      moves.push(m.what);
      const pic = {answer: 'answered', probe: moves.filter((x) => x === 'probe').length === 2 ? 'probes' : null, spare: 'spare', tray: 'tray', put: 'put', pull: 'pulled'}[m.what] ?? (m.what === 'step' && moves.filter((x) => x === 'step').length === 3 ? 'open' : null);
      if (pic) await shot(pic);
    }
    const well = await step('узел в норме', (B) => ({health: B.R.st.vehicles.find((v) => v.id === B.car).parts.cooler, code: B.r().code, lit: B.x().rig.root.visible}));
    check('узел починен руками по подсказкам ноутбука', well.health > 90 && !well.code && ['answer', 'probe', 'power', 'step', 'pull', 'tray', 'spare', 'put', 'back'].every((w) => moves.includes(w)), {moves, well});
    await shot('well');
    const away = await step('сложить кейс и взять с собой', (B) => B.packUp());
    const end = await step('за руль, кейс на место', (B) => { B.sit(B.car, 0); B.go(0.6); const put = B.place('dock'); B.go(1); return {put, dock: B.cab().dock?.kind, hand: B.hand(), ...B.dash()}; });
    check('кейс снова между сиденьями', end.dock === 'diagkit' && !end.hand && !end.note, {away, end});
    await shot('stowed');
    check('приборы: кода нет, охлаждение в норме', !end.warn?.length && end.good.includes('О-21') && end.good.includes('норма'), end);
    await shot('dash-well');
    await honest('починка');
  }

  if (await part('cab')) {
    await step('за рулём', (B) => { const r = B.jump('diag_drive'); B.dash(); return {r}; });
    const gun = await step('карабин из-под потолка и обратно', (B) => { const was = B.cab().rack?.id, took = B.take('rack', 'carbine'), tool = B.R.W.tool, empty = B.cab().rack; B.key('Mouse0'); B.go(0.3); const said = B.R.prompt(), put = B.place('rack'); return {took, tool, empty, said, put, back: B.cab().rack?.id === was}; });
    check('оружие берут и вешают с сиденья, в кабине оно не стреляет', gun.back && !gun.tool && gun.empty === null, gun);
    const drink = await step('бутылка: взять, пить и ехать', (B) => {
      const took = B.take('ring', 'bottle'), ml = B.hand().ml, at = B.my().pos.slice(); B.key('KeyF'); B.M.input({KeyW: true}); B.go(1); const wheel = B.wheel(); B.M.input({KeyW: false}); B.halt(); B.calm();
      const way = Math.hypot(...[0, 1, 2].map((i) => B.my().pos[i] - at[i])); B.key('KeyX'); B.until(() => !B.hand(), 4, `the bottle is back (${B.say()})`, B.see); B.calm(); return {took, ml, left: B.cab().ring?.ml, wheel, way: +way.toFixed(1)};
    });
    check('пьют одной рукой, другая ведёт; бутылка снова в кольце', drink.left < drink.ml && drink.wheel[0] === 1 && drink.wheel[1] === 0 && drink.way > 2, drink);
    await shot('wheel');
    const dash = await step('экран и тумблеры', (B) => {
      const L = B.V.FLAG.lights, E = B.V.FLAG.engine, on = (f) => !!(B.my().flags & f), was = {l: on(L), e: on(E)}, out = {};
      out.light = [B.touch('toggle:light'), on(L) !== was.l]; out.light2 = [B.touch('toggle:light'), on(L) === was.l];
      out.engine = [B.touch('toggle:engine'), on(E) !== was.e]; B.touch('toggle:engine');
      out.warn = [B.touch('toggle:warn'), B.my().told.page?.id === 'cooler']; out.back = [B.touch('side:back'), !B.my().told.page]; out.motor = [B.touch('side:motor'), B.my().told.page?.id === 'motor' && B.my().told.page.lines[0] === 'исправно']; B.touch('side:back');
      out.park = [B.touch('main:park'), B.my().told.handbrake]; B.M.input({KeyW: true}); B.go(0.6); B.see(); out.drive = [null, !B.my().told.handbrake && B.my().v > 0.2]; B.M.input({KeyW: false}); B.halt();
      return out;
    });
    check('свет, мотор, неисправность, малый экран и тормоз отвечают пальцу', Object.values(dash).every((v) => v[1]), dash);
    const seat = await step('с места пассажира', (B) => { B.key('KeyV'); B.go(1.6); B.see(); const at = B.V.riding.seat, took = B.take('dock', 'diagkit'), put = B.place('dock'), page = [B.touch('side:cooler'), B.my().told.page?.id], main = (() => { const t = B.V.toSys(B.car, B.my().m.screens[0].s.c); B.eyes(t); B.eyes(t); return B.H.focus?.id ?? null; })(); return {at, took, put, page, main}; });
    check('пассажир достаёт кейс и малый экран, приборы водителя не трогает', seat.at === 1 && seat.page[1] === 'cooler' && !seat.main, seat);
    await shot('passenger');
    await honest('кабина');
  }

  if (await part('mouse')) {
    await step('вездеход, кейс раскрыт', (B) => ({r: B.jump('diag_rover_cooler')}));
    const on = await step('присесть и освободить мышь', (B) => {
      const L = B.R.diag.engine; B.tap(() => L.middle(B.x()), 'the machine', (l) => !!l); B.until(() => L.knee.ready, 4, 'on the knee'); B.go(0.2);
      const hint = B.R.prompt(); B.key('Mouse2'); B.go(1.2); const head = {...B.g.head}, a = B.edge();
      B.M.input({dx: 5000, dy: -5000}); B.go(1.2); const b = B.edge(), turn = Math.hypot(B.g.head.yaw - head.yaw, B.g.head.pitch - head.pitch); B.M.input({dx: -5000, dy: 5000}); B.go(1.2);
      return {hint, on: B.R.free.on, a, b, c: B.edge(), turn: +turn.toFixed(3), plan: B.R.free.plan};
    });
    check('свободная мышь: узел и ноутбук всегда целиком в кадре, вид лишь слегка плывёт', on.on && [on.a, on.b, on.c].every((e) => e[0] <= 1 && e[1] <= 1) && on.turn > 0.01 && on.turn < 0.15, on);
    await shot('mouse');
    const moves = [];
    for (let i = 0; i < 40; i++) {
      const m = await step(`мышь ${i + 1}`, (B) => { const was = B.g.pose.eye.slice(), m1 = B.move(); return {...m1, still: Math.hypot(...was.map((v, j) => v - B.g.pose.eye[j])), edge: B.edge()}; });
      if (m.over) break;
      moves.push(m);
      if (['spare', 'answer'].includes(m.what) || (m.what === 'probe' && moves.filter((x) => x.what === 'probe').length === 2)) await shot(`mouse-${m.what}`);
    }
    const well = await step('узел в норме', (B) => ({health: B.R.st.vehicles.find((v) => v.id === B.car).parts.cooler, code: B.r().code}));
    check('весь ремонт сделан свободной мышью, вид не сдвинулся', well.health > 90 && !well.code && moves.every((m) => m.still < 0.01 && m.edge[0] <= 1 && m.edge[1] <= 1), {well, moves: moves.map((m) => [m.what, m.still, m.edge])});
    const off = await step('обычный взгляд снова', (B) => { B.key('Mouse2'); B.go(1); return {on: B.R.free.on, hint: B.R.free.hint, add: B.g.fovAdd}; });
    check('та же кнопка возвращает обычный взгляд', !off.on, off);
    await honest('свободная мышь');
  }

  if (await part('free')) {
    await step('вездеход, кейс уже раскрыт', (B) => { const r = B.jump('diag_rover_cooler'); return {r}; });
    const own = await step('открыть и закрыть, когда хочется', (B) => {
      const L = B.R.diag.engine, G = () => B.x().rig.B.grip;
      B.tap(() => L.middle(B.x()), 'the machine', (l) => !!l); B.until(() => L.knee.ready, 4, 'on the knee');
      const s = [B.lead(() => L.markSys(B.x(), G().power)), B.lead(() => L.markSys(B.x(), G().steps[0])), B.lead(() => L.markSys(B.x(), G().steps[1])), B.lead(() => L.markSys(B.x(), G().steps[2]))].map((x) => x.top), open = B.r().steps.slice();
      B.go(0.5); const b = [B.lead(() => L.markSys(B.x(), G().steps[2])), B.lead(() => L.markSys(B.x(), G().steps[1])), B.lead(() => L.markSys(B.x(), G().steps[0]))].map((x) => x.top); return {s, open, b, shut: B.r().steps.slice(), log: B.R.log.slice(-8).map((x) => `${x.kind}:${x.ok}`)};
    });
    check('узел открывается и закрывается без разрешения ноутбука', own.open.reduce((x, y) => x + y, 0) === 3 && own.shut.every((v) => v === 0), own);
    const mute = await step('подсказка с названием детали выключена одним местом', (B) => {
      const L = B.R.diag.engine, k = [...L.kits.all.values()][0], D = B.R.data.diag, out = []; for (let i = 0; i < 12 && (B.r().a == null || B.r().b == null); i++) B.move();
      const see = () => { B.go(0.3); return {what: L.words.shown(B.x(), B.r(), k).what, say: L.words.shown(B.x(), B.r(), k).say}; };
      const was = D.hints.unit; D.hints.unit = true; out.push(see()); D.hints.unit = false; out.push(see()); D.hints.unit = was; return {out, names: B.x().m.units.map((u) => u.name.toLowerCase())};
    });
    check('с подсказкой названа деталь или шаг к ней, без неё решает игрок', mute.out[0].what !== 'choose' && mute.out[1].what === 'choose' && !mute.names.some((n) => mute.out[1].say.toLowerCase().includes(n)), mute);
    await honest('открыть просто так');
  }

  if (await part('order')) {
    const a = await step('наряд: вездеход заказчика', (B) => { const r = B.jump('forge_garage'); B.id = `${r.car}/wheel_rl`; B.go(1); return {r, job: B.R.st.forge.jobs.find((j) => j.car === r.car), money: B.R.st.person.wallet ?? null}; });
    check('наряд взят, колесо заказчика разбито', a.job?.status === 'taken' || a.job?.status === 'active', a);
    await step('кейс из его кабины', (B) => { B.sit(B.car, 0); B.go(0.6); B.see(); const said = B.take('dock', 'diagkit'), at = B.out(); B.calm(); return {said, at, hand: B.hand()?.kind}; });
    const up = await step('кейс рядом с колесом, присесть', (B) => {
      const L = B.R.diag.engine; B.stand([-2.7, 0, 1.3], 0.4); B.tap(() => L.middle(B.x()), 'the machine', (l) => l?.what === 'stand'); B.until(() => [...L.kits.all.values()].some((k) => k.k >= 1), 8, `the case is up (${B.say()})`); B.calm();
      B.tap(() => L.middle(B.x()), 'the machine', (l) => !!l); B.until(() => L.knee.ready, 4, `on the knee (${B.say()})`); B.go(0.4); return {nests: L.kits.nests([...L.kits.all.values()][0]).map((n) => n && `${n.machine}/${n.id}`), next: L.next(B.id)?.say};
    });
    check('в гнёздах запасные охлаждения, как с завода', up.nests.every((n) => n?.startsWith('cooler/')), up);
    const tape = await step('скрутка на время', (B) => {
      const L = B.R.diag.engine, k = [...L.kits.all.values()][0]; B.tap(() => L.kits.sys(k, L.kits.at.tape()), 'the tape', (l) => l?.what === 'roll'); B.go(0.5);
      const led = B.lead(() => L.middle(B.x())); B.go(21); return {led, health: B.R.st.vehicles.find((v) => v.id === B.car).parts.wheel_rl, say: L.next(B.id)?.say};
    });
    check('скрутка держит 40 %', tape.health === 40, tape);
    const moves = [];
    for (let i = 0; i < 50; i++) { const m = await step(`наряд, ход ${i + 1}`, (B) => B.move()); if (m.over) break; moves.push(m.what); }
    const end = await step('сдано', (B) => { B.go(1.5); return {health: B.R.st.vehicles.find((v) => v.id === B.car)?.parts.wheel_rl, job: B.R.st.forge.jobs.find((j) => j.id === 'fix_rover')?.status}; });
    check('колесо починено узлом из мастерской, наряд сдан', end.health === 100 && end.job === 'done' && moves.includes('fill'), {moves, end});
    await honest('наряд');
  }

  if (await part('walk')) {
    await step('батарея вездехода', (B) => ({r: B.jump('diag_rover_battery')}));
    const go1 = await step('щуп в руке, шаг вбок и назад', (B) => {
      const L = B.R.diag.engine, k = [...L.kits.all.values()][0], eye = () => B.g.pose?.eye.slice() ?? null, far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
      B.tap(() => L.middle(B.x()), 'the machine', (l) => !!l); B.until(() => L.knee.ready, 4, 'on the knee'); B.go(0.3);
      B.tap(() => L.kits.sys(k, L.kits.at.probe('b')), 'probe b', (l) => l?.what === 'probe' && l.which === 'b'); B.go(0.5);
      const at = eye(), out = {}; let jump = 0, was = at;
      const press = (c, s) => { B.M.input({[c]: true}); was = eye(); for (let i = 0; i < s * 60; i++) { B.M.advance(1 / 60); const e = eye(); if (!e) break; jump = Math.max(jump, far(e, was)); was = e; } B.M.input({[c]: false}); B.go(0.2); };
      press('KeyD', 0.5); out.side = +far(eye(), at).toFixed(2); press('KeyS', 0.3); out.back = +far(eye(), at).toFixed(2); press('KeyW', 1.5);
      return {...out, on: L.knee.on, hold: L.hold?.what, which: L.hold?.which, jump: +jump.toFixed(3), prompt: B.R.prompt()};
    });
    check('шаг двигает и не сбрасывает ни колено, ни щуп в руке', go1.on && go1.hold === 'probe' && go1.which === 'b' && go1.side > 0.25 && go1.jump < 0.03, go1);
    const along = await step('вдоль борта к соседнему узлу', (B) => {
      const L = B.R.diag.engine, from = L.knee.id(); B.key('KeyX'); B.go(0.4); B.M.input({KeyA: true}); let t = 0; while (L.knee.on && L.knee.id() === from && t < 4) { B.go(0.05); t += 0.05; } B.M.input({KeyA: false}); B.go(0.3); return {from, to: L.knee.id(), t: +t.toFixed(1), on: L.knee.on};
    });
    check('вдоль машины колено доходит до соседнего узла', along.on && along.to && along.to !== along.from, along);
    const free = await step('то же свободной мышью', (B) => {
      const L = B.R.diag.engine; B.key('Mouse2'); B.go(1.2); const on = B.R.free.on, at = B.g.pose.eye.slice(); let jump = 0, was = at;
      B.M.input({KeyD: true}); for (let i = 0; i < 24; i++) { B.M.advance(1 / 60); const e = B.g.pose?.eye; if (!e) break; jump = Math.max(jump, Math.hypot(...e.map((v, k) => v - was[k]))); was = e.slice(); } B.M.input({KeyD: false}); B.go(1);
      const out = {on, still: B.R.free.on, knee: L.knee.on, way: +Math.hypot(...B.g.pose.eye.map((v, i) => v - at[i])).toFixed(2), jump: +jump.toFixed(3), edge: B.edge()}; B.key('Mouse2'); B.go(1); return out;
    });
    check('свободная мышь шагом не сбрасывается, всё остаётся в кадре', free.on && free.still && free.knee && free.way > 0.1 && free.jump < 0.06 && free.edge[0] <= 1 && free.edge[1] <= 1, free);
    const off = await step('уйти и встать', (B) => {
      const L = B.R.diag.engine; B.key('KeyC'); B.until(() => !L.knee.on, 3, 'C stands up'); const c = true;
      B.stand([2.35, 0, 0.7], 0.3); B.tap(() => L.middle(B.x()), 'the machine', (l) => !!l); B.until(() => L.knee.ready, 4, 'on the knee again');
      B.M.input({KeyS: true}); B.until(() => !L.knee.on, 5, 'walking away ends it'); B.M.input({KeyS: false}); return {c, d: +Math.hypot(...L.middle(B.x()).map((v, i) => v - B.G.eyeWorld()[i])).toFixed(1)};
    });
    check('C поднимает на ноги, уйти от машины тоже можно', off.c && off.d > 1.8, off);
    await honest('шаг у узла');
  }

  if (await part('car')) {
    await step('батарея вездехода, кейс в руку', (B) => { const r = B.jump('diag_rover_battery'); B.go(0.6); return {r, took: B.packUp()}; });
    const show = await step('превью: на штативе и без', (B) => {
      const L = B.R.diag.engine, at = () => B.point([0.35, 0.8, 1.2]); B.stand([1.8, 0, 1.25], 0.25); B.eyes(at()); B.go(0.8); B.eyes(at()); B.go(0.5);
      const ghost = () => { const m = B.R.view.scene.getObjectByName('things:ghost'); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return +(b.max.y - b.min.y).toFixed(2); };
      const a = {say: B.R.prompt(), legs: L.legs, tall: ghost()}; B.key('KeyR'); B.go(0.5); return {a, b: {say: B.R.prompt(), legs: L.legs, tall: ghost(), spot: L.spotFor({kind: 'diagkit'}, 0)?.ok}};
    });
    check('превью и визор показывают, стоит ли штатив', show.a.legs && !show.b.legs && show.a.tall > show.b.tall + 0.4 && show.a.say.join().includes('на штативе') && show.b.say.join().includes('без штатива') && show.b.spot, show);
    const up = await step('в кузов и раскрыть', (B) => {
      const L = B.R.diag.engine; B.eyes(B.point([0.35, 0.8, 1.2])); B.key('KeyF'); B.until(() => [...L.kits.all.values()].some((k) => k.k >= 1), 8, `the case is open (${B.say()})`); B.calm(); const k = [...L.kits.all.values()][0], w = B.R.st.person.world.find((d) => d.id === k.id);
      return {on: w?.on, legs: w?.module?.legs, note: B.R.cabin.note(B.my())};
    });
    check('кейс раскрыт в кузове без штатива', up.on?.car && up.legs === false && up.note.includes('кейс'), up);
    await shot('kit-on-bed');
    await step('присесть к узлу', (B) => { const L = B.R.diag.engine; B.stand([2.2, 0, 0.6], 0.3); B.tap(() => L.middle(B.x()), 'the machine', (l) => !!l && !l.kit); B.until(() => L.knee.ready, 4, `on the knee (${B.say()})`); B.go(0.4); return {}; });
    await shot('kit-on-bed-knee');
    const moves = []; for (let i = 0; i < 50; i++) { const m = await step(`из кузова, ход ${i + 1}`, (B) => B.move()); if (m.over) break; moves.push(m.what); }
    const well = await step('узел в норме, машина стоит', (B) => { const health = B.R.st.vehicles.find((v) => v.id === B.car).parts.battery; B.key('KeyC'); B.until(() => !B.R.diag.engine.knee.on, 3, 'up'); B.sit(B.car, 0); const was = B.my().pos.slice(); B.M.input({KeyW: true}); B.go(2); B.M.input({KeyW: false}); const way = Math.hypot(...B.my().pos.map((v, i) => v - was[i])); B.halt(); return {health, way: +way.toFixed(2), told: B.dash().note}; });
    check('узел починен с кейса в кузове, а машина с ним не едет', well.health > 90 && well.way < 0.2 && moves.includes('put'), {moves, well});
    const back = await step('сложить, взять, на место в кабину, поехать', (B) => { B.out(); B.calm(); B.stand([1.8, 0, 1.25], 0.3); const a = B.packUp(); B.sit(B.car, 0); B.go(0.6); B.see(); B.place('dock'); const was = B.my().pos.slice(); B.M.input({KeyW: true}); B.go(2); B.M.input({KeyW: false}); const way = Math.hypot(...B.my().pos.map((v, i) => v - was[i])); B.halt(); return {a, way: +way.toFixed(1)}; });
    check('без кейса на кузове машина едет', back.way > 1, back);
    const busy = await step('фляга в кузове, кейс рядом с ней', (B) => {
      const L = B.R.diag.engine, lies = () => B.H.store.placed.find((e) => e.tag === `car:${B.car}`), cell = B.my().def.cells.at(-1);
      B.out(); B.calm(); B.key('Digit3'); B.until(() => B.hand()?.kind === 'canteen', 4, `the flask in the hand (${B.say()})`); B.calm();
      B.stand([cell[0] + 1.6, 0, cell[2]], 0.3); const put = B.tap(() => B.point([cell[0], cell[1] - 0.55, cell[2]]), 'the bed', () => true); B.until(() => !B.hand() && lies(), 4, `the flask lies in the bed (${B.say()})`); B.calm();
      B.sit(B.car, 0); B.go(0.6); B.see(); B.take('dock', 'diagkit'); B.out(); B.calm(); B.stand([cell[0] + 1.6, 0, cell[2]], 0.3);
      if (L.legs) B.key('KeyR');
      const spot = (q) => { B.eyes(q); B.eyes(q); B.go(0.3); const s = L.spotFor({kind: 'diagkit'}, 0); return s && {ok: s.ok, why: s.why ?? null, say: B.R.prompt()}; }, at = lies().sys.slice(), all = [];
      const on = spot(at); B.key('KeyF'); B.go(1); const kept = B.hand()?.kind;
      for (const [x, z] of [[0, 0.45], [0, -0.45], [0.45, 0], [-0.45, 0], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) { const q = B.R.vehicles.toSys(B.car, [cell[0] + x, cell[1] - 0.6, cell[2] + z]); all.push([x, z, spot(q)]); }
      return {put, lies: lies().kind, on, kept, all};
    });
    check('на вещь в кузове кейс не ставится, превью говорит «занято», рядом место есть', busy.on && !busy.on.ok && busy.on.why === 'занято' && busy.kept === 'diagkit' && busy.all.some((a) => a[2]?.ok), busy);
    await shot('kit-by-thing');
    await honest('кейс на машине');
  }

  if (await part('bay')) {
    // The box of spares (region/bay.mjs): bought, filled for the money there is, opened, a part into the case and back, then taken out.
    const buy = await step('пустой кузов у мастерской: поставить отсек', (B, j) => {
      const r = B.jump(j); B.car = r.car; B.go(0.8);
      const p0 = B.R.vehicles.toSys(B.car, [0, 0.86, 1.62]); B.eyes(p0); B.go(0.3); const said = B.R.prompt(); B.key('KeyE'); B.go(0.5);
      return {said, on: B.R.st.bay.on[B.car], price: B.R.st.bay.price};
    }, 'bay_shop');
    check('отсек ставят взглядом на кузов у мастерской, цена сказана', /45 кр/.test(buy.said?.[1] ?? '') && Array.isArray(buy.on), buy);
    const fill = await step('держать E: докупить на сколько хватает денег', (B) => {
      B.eyes(B.R.bay.point(B.car)); B.go(0.3); const said = B.R.prompt(); B.key('KeyE', 0.9); B.go(0.5);
      return {said, n: B.R.st.bay.on[B.car].length, dear: B.R.st.bay.fill[B.car]?.dear};
    });
    check('запасные докупают с полки, лишнего не спишут', fill.n > 6 && fill.n + (fill.dear ?? 0) === 18, fill);
    await honest('отсек куплен');
    const take = await step('полный отсек: выдвинуть, деталь в кейс', (B, j) => {
      const r = B.jump(j); B.car = r.car; B.go(0.8); const n0 = B.R.st.bay.on[B.car].length;
      const c = B.R.vehicles.byId(B.car); B.eyes(B.R.bay.point(B.car)); B.go(0.3); const shut = B.R.prompt(); B.key('KeyE'); B.go(1);
      const open = B.R.bay.boxes.get(B.car).k, seen = [];
      for (const key of B.R.st.bay.on[B.car]) { B.eyes(B.R.bay.point(B.car, key)); B.go(0.12); if (B.R.bay.aim?.key !== key) seen.push(key); }
      const key = 'motor/key'; B.eyes(B.R.bay.point(B.car, key)); B.go(0.2); const said = B.R.prompt(); B.key('KeyE'); B.go(0.4);
      const nests = () => [...B.R.diag.engine.kits.all.values()][0]?.e.data.module.nests, had = nests(), left = B.R.st.bay.on[B.car].includes(key), n1 = B.R.st.bay.on[B.car].length, lid = B.R.bay.boxes.get(B.car).lid.filter((m) => m.visible).length;
      B.eyes(B.R.bay.point(B.car, key)); B.go(0.2); const back = B.R.prompt(); B.key('KeyE'); B.go(0.4);
      return {shut, open, seen, said, had, left, lid, n0, n1, back, now: B.R.st.bay.on[B.car].length, nests: nests(), kind: c.kind};
    }, 'bay_full');
    check('каждое гнездо даётся взгляду', take.open > 0.99 && !take.seen.length, take);
    check('деталь ушла в кейс, прежняя легла на крышку, потом своя вернулась в гнездо', take.lid === 1 && take.n0 === take.n1 && take.had.includes('motor/key') && !take.left && !take.nests.includes('motor/key') && /вернуть/.test(take.back?.[1] ?? '') && take.now >= take.n1, take);
    await shot('bay-open');
    const motor = await step('ящик задвинут: блок тяги под ним', (B) => {
      B.eyes(B.R.bay.point(B.car)); B.go(0.3); B.key('KeyE'); B.go(1); const L = B.R.diag.engine, x = L.all.get(`${B.car}/motor`), shut = !B.R.bay.boxes.get(B.car).want;
      const tries = [[0, 0, 3.05], [0, 0, 2.75]].map((at) => { B.stand(at, 0.2); B.eyes(L.middle(x)); B.go(0.3); return {box: B.R.bay.aim?.what ?? null, say: B.R.prompt()?.[0]}; });
      B.stand([0, 0, 3.05], 0.2); return {shut, tries};
    });
    check('с отсеком в кузове к блоку тяги подойти можно', motor.shut && motor.tries.every((t) => !t.box && /блок тяги|щиток/i.test(t.say ?? '')), motor);
    await step('снова выдвинуть', (B) => { B.eyes(B.R.bay.point(B.car)); B.go(0.3); B.key('KeyE'); B.go(1); return {}; });
    const off = await step('держать E на открытом ящике: снять отсек', (B) => { B.eyes(B.R.bay.point(B.car)); B.go(0.3); const said = B.R.prompt(); B.key('KeyE', 0.9); B.go(0.5); return {said, on: !!B.R.st.bay.on[B.car], kept: B.R.st.bay.kept, gone: !B.R.bay.boxes.has(B.car)}; });
    check('снятый отсек ждёт в мастерской', !off.on && off.kept === 1 && off.gone, off);
    await honest('отсек');
  }

  if (want('reach')) {
    const cars = (opt.cars ?? 'rover,truck,apc,buggy').split(','), only = opt.machines?.split(',') ?? ['cooler', 'battery', 'motor', 'computer', 'steer', 'wheel', 'gun']; let all = 0; const bad = [];
    if (await part('reach')) for (const car of cars) for (const machine of only.filter((m) => m !== 'gun' || car === 'apc' || car === 'buggy')) {
      const q = await step(`${car}_${machine}: всё ли даётся взгляду`, (B, j) => { B.jump(j); B.go(0.8); return B.reachAll(); }, `diag_${car}_${machine}`); all += q.n; bad.push(...q.out.map((w) => `${car}_${machine}: ${w}`));
    }
    check('каждое гнездо, ручка и деталь в любом положении узла даётся взгляду', all > 100 && !bad.length, {all, bad});
  }

  if (want('each')) {
    const MACHINES = ['cooler', 'battery', 'motor', 'computer', 'steer', 'wheel', 'gun'], cars = (opt.cars ?? 'rover,truck,apc,buggy').split(','), only = opt.machines?.split(',') ?? MACHINES;
    for (const car of cars) {
      if (!(await part('each'))) break;
      let first = true;
      for (const machine of MACHINES.filter((m) => only.includes(m) && (m !== 'gun' || car === 'apc' || car === 'buggy'))) {
        const id = `${car}_${machine}`;
        // One that stops does not keep the others from being tried.
        try {
          await step(`${id}: кейс раскрыт у узла`, (B, j) => { const r = B.jump(j); B.go(0.8); return {r, cause: B.r().cause}; }, `diag_${id}`);
          await step(`${id}: присесть`, (B) => { const L = B.R.diag.engine, said = B.tap(() => L.middle(B.x()), 'the machine', (l) => !!l); B.until(() => L.knee.ready, 4, `on the knee (${B.say()})`); B.go(0.4); return {said, far: B.far().slice(0, 1)}; });
          const seen = await step(`${id}: свободная мышь`, (B) => { B.key('Mouse2'); B.go(1.2); const e = B.edge(), on = B.R.free.on, was = [B.g.fovBase, B.g.fovAdd, B.R.view.camera.fov], plan = +B.R.free.plan.fov.toFixed(1); B.key('Mouse2'); B.go(1); return {on, e, fov: +B.R.view.camera.fov.toFixed(0), plan, was}; });
          check(`${id}: узел и ноутбук целиком в кадре свободной мыши`, seen.on && seen.e[0] <= 1 && seen.e[1] <= 1, seen);
          const moves = [], cause = (await step(`${id}: причина`, (B) => ({cause: B.r().cause}))).cause;
          for (let i = 0; i < 50; i++) { const m = await step(`${id}: ход ${i + 1}`, (B) => B.move()); if (m.over) break; moves.push(m.what); }
          const well = await step(`${id}: в норме`, (B) => ({health: B.R.st.vehicles.find((v) => v.id === B.car).parts[B.id.split('/')[1]], code: B.r().code}));
          check(`${id}: починен руками, причина ${cause}`, well.health > 90 && !well.code && ['answer', 'probe', 'pull', 'spare', 'put'].every((w) => moves.includes(w)), {moves, well});
          await honest(id);
        } catch (e) { check(`${id}: дошёл до конца`, false, e.message); continue; }
        if (!first) continue;
        first = false;
        await step(`${car}: сложить кейс и взять`, (B) => B.packUp());
        const end = await step(`${car}: за руль, кейс на место и снова в руку`, (B) => { B.sit(B.car, 0); B.go(0.6); B.see(); const put = B.place('dock'), dock = B.cab().dock?.kind; B.go(1); const took = B.take('dock', 'diagkit'), back = B.place('dock'); return {put, dock, took, back, ...B.dash()}; });
        await step('взгляд на кейс', (B) => { B.eyes(B.hold('dock')()); B.go(0.3); B.see(); return {}; });
        await shot(`dock-${car}`);
        check(`${car}: у кейса своё место в кабине, до него достают с сиденья`, end.dock === 'diagkit' && !end.note, end);
        await honest(`${car}, кабина`);
      }
    }
  }
});
