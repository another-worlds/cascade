// The bot of the repair by hand (ADR 0097): a rover whose dashboard shows a
// code, from the driver's seat and back into it, with the keys, the gaze and
// the mouse of a player.
//
//   drive   the code on the dashboard, out, the box, the case out of it and up
//           beside the machine; E without the mouse moves nothing; the question
//           of the program, the two probes; the covers open under the hand; the
//           dead unit out, a spare in; all shut, the power on, the machine
//           tests itself; the case back into its box; the dashboard is well
//   free    the machine opens and shuts whenever one wants, the program does not have to agree
//
// A handle is led the way the visor's arrow shows, one of eight, as a player
// does; nothing but the input moves the hands.
//
// Checks: every accepted act was within the reach of the hands (BODY-2), the
// eyes never jumped (WORLD-2), the money's sum, no error on the page.
//
// Usage: node apps/mvp/tools/route-diag.mjs BUILD_DIR OUT_DIR [--node] [--shots=0] [--only=drive,free]
import {argsOf, createBot} from './road-bot.mjs';

const {build, out, opt} = argsOf('usage: node tools/route-diag.mjs BUILD_DIR OUT_DIR [--only=drive,free] [--node]');
const want = (k) => !opt.only || opt.only.split(',').includes(k);
const {run, step, check, shot, fresh} = await createBot({build, out, opt, name: 'diag'});

/* eslint-disable no-undef */
/** In the page: what this bot adds to the hands of road-bot.mjs. */
function installDiag() {
  const B = window.__bot, {M, G, g, R} = B, go = B.go, H = R.hands, V = R.vehicles, E = () => R.diag.engine;
  const p = () => R.st.person, WAY = {'→': [1, 0], '↗': [0.71, 0.71], '↑': [0, 1], '↖': [-0.71, 0.71], '←': [-1, 0], '↙': [-0.71, -0.71], '↓': [0, -1], '↘': [0.71, -0.71]};
  Object.assign(B, {
    jump: (id) => { const r = M.debug.jump(id); if (!r) B.stop(`no start ${id}`); go(0.5); B.car = r.result.car; B.id = `${r.result.car}/cooler`; return r.result; },
    x: () => E().all.get(B.id), r: () => { R.refresh(); return E().stateOf(B.x()); },
    hand: () => p().hand ?? p().hands ?? null,
    say: () => JSON.stringify(M.visorLines?.() ?? null),
    /** The vehicles are drawn once: their screens, the hands on the wheel. */
    see: () => { const e = G.camera(); V.draw(e.eye, e.q, 0.02); },
    /** What the vehicle's own screen was told to show last. */
    dash: () => { const c = V.byId(B.car), d = c.m.dash; if (!d.told) { const was = d.draw; d.draw = (s, ...a) => { d.told = s; return was.call(d, s, ...a); }; } go(0.3); B.see(); const s = d.told; return {warn: s?.warn, good: s?.good, note: s?.note}; },
    calm: (s = 8) => B.until(() => !H.rig.cur && !E().knee.moving && !(E().hold && E().act), s, `the hands are still busy (${H.rig.cur?.name ?? H.rig.cur?.id})`, B.see),
    /** A point of the vehicle in the system frame, or where one stands beside it. */
    car: (q) => V.toSys(B.car, q), stand: (q, near = 0.5) => B.walk(g.frame.toLocal(V.toSys(B.car, q)), near),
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
          const f = x.S.flow, want = f > 0.8 ? 'runs' : f > 0.1 ? 'crawls' : 'stands', b = k.screen.buttons.find((y) => y.id === `answer:${want}`);
          if (!b) B.stop(`no button ${want}: ${k.screen.buttons.map((y) => y.id)}`);
          B.tap(() => K.sys(k, K.at.screen(b.x + b.w / 2, b.y + b.h / 2)), b.id, (l) => l?.button === b.id); out.eye = want; break;
        }
        case 'probe':
          if (q.hold !== 'probe') { out.took = B.tap(at, `probe ${q.which}`, (l) => l?.what === 'probe' && l.which === q.which); go(0.5); }
          out.put = B.tap(at, `socket ${q.which}`, (l) => l?.what === 'socket' && l.which === q.which); B.until(() => B.r()[q.which] != null, 3, `the probe reads (${B.say()})`); out.value = B.r()[q.which]; break;
        case 'spare': out.took = B.tap(at, 'a spare', (l) => l?.what === 'spare' && l.unit === q.unit); go(0.5); if (L.hold?.what !== 'unit') B.stop(`no spare in the hand ${B.say()}`); return out;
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
    await step('выйти', (B) => { const at = B.out(); B.calm(); return {at}; });
    const box = await step('к ящику, открыть', (B) => {
      const t = B.stand([-1.75, 0, 1.25]), sys = () => B.R.diag.boxes.sys(B.R.diag.boxes.all.get(B.car), [0, 0.19, 0.1]);
      const said = B.tap(sys, 'the box', (l, f) => f?.kind === 'diagbox' && f.id.endsWith(':door')); B.calm(); B.go(0.6); return {t, said, st: B.R.st.diag.cars[B.car].open};
    });
    check('ящик открыт', box.st === true, box);
    await shot('box');
    const kit = await step('кейс в руку', (B) => {
      const e = () => B.R.hands.store.placed.find((x) => x.kind === 'diagkit'); if (!e()) B.stop('no case in the box');
      const said = B.tap(() => e().mid ?? e().sys, 'the case', (l, f) => f?.e?.kind === 'diagkit'); B.until(() => B.hand()?.kind === 'diagkit', 5, `the case in the hand (${B.say()})`); B.calm(); return {said, prompt: B.R.prompt()};
    });
    await shot('kit-in-hand');
    const up = await step('кейс рядом с узлом', (B) => {
      B.stand([-2.05, 0, 0.72], 0.35);
      const said = B.tap(() => B.R.diag.engine.middle(B.x()), 'the machine', (l) => l?.what === 'stand'), K = B.R.diag.kits; const t = B.until(() => [...K.all.values()].some((k) => k.k >= 1), 8, `the case is up (${B.say()})`); B.calm();
      const k = [...K.all.values()][0]; return {said, t, near: !!B.R.diag.engine.next(B.id).kit, foot: +(B.g.frame.toLocal(k.e.sys)[1]).toFixed(2), left: B.R.st.diag.cars[B.car]};
    });
    check('кейс раскрыт у узла, провода достают', up.near && up.left.home === false, {kit, up});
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
    const away = await step('сложить кейс и убрать в ящик', (B) => {
      const L = B.R.diag.engine, K = L.kits, k = [...K.all.values()][0], id = k.id, e = () => B.R.hands.store.get(id);
      B.eyes(K.sys(k, K.at.body())); const said = B.R.prompt(); B.key('KeyF'); B.until(() => !K.all.size, 6, `the case is down (${B.say()})`); B.calm();
      if (L.knee.on) { B.key('KeyS'); B.until(() => !L.knee.on, 3, 'up'); }
      B.tap(() => e().mid ?? e().sys, 'the case', (l, f) => f?.e?.kind === 'diagkit'); B.until(() => B.hand()?.kind === 'diagkit', 5, `the case in the hand (${B.say()})`); B.calm();
      B.stand([-1.75, 0, 1.25]); const sys = (y, z) => () => B.R.diag.boxes.sys(B.R.diag.boxes.all.get(B.car), [0, y, z]);
      const put = B.tap(sys(0.19, 0), 'the box', (l, f) => f?.kind === 'diagbox' && f.id.endsWith(':in')); B.until(() => !B.hand(), 5, `the case in the box (${B.say()})`); B.calm();
      const shut = B.tap(sys(0.51, 0.26), 'its door', (l, f) => f?.kind === 'diagbox' && f.id.endsWith(':lid')); B.calm(); B.go(0.6); return {said, put, shut, st: B.R.st.diag.cars[B.car]};
    });
    check('кейс в ящике, ящик закрыт', away.st.home && !!away.st.kit && !away.st.open, away);
    await shot('stowed');
    const end = await step('снова за руль', (B) => { B.sit(B.car, 0); B.go(1); return B.dash(); });
    check('приборы: кода нет, охлаждение в норме', !end.warn?.length && end.good.includes('О-21') && end.good.includes('норма'), end);
    await shot('dash-well');
    await honest('починка');
  }

  if (await part('free')) {
    await step('вездеход, кейс уже раскрыт', (B) => { const r = B.jump('diag_kit'); return {r}; });
    const own = await step('открыть и закрыть, когда хочется', (B) => {
      const L = B.R.diag.engine, G = () => B.x().rig.B.grip;
      B.tap(() => L.middle(B.x()), 'the machine', (l) => !!l); B.until(() => L.knee.ready, 4, 'on the knee');
      const s = [B.lead(() => L.markSys(B.x(), G().power)), B.lead(() => L.markSys(B.x(), G().steps[0])), B.lead(() => L.markSys(B.x(), G().steps[1])), B.lead(() => L.markSys(B.x(), G().steps[2]))].map((x) => x.top), open = B.r().steps.slice();
      B.go(0.5); const b = [B.lead(() => L.markSys(B.x(), G().steps[2])), B.lead(() => L.markSys(B.x(), G().steps[1])), B.lead(() => L.markSys(B.x(), G().steps[0]))].map((x) => x.top); return {s, open, b, shut: B.r().steps.slice(), log: B.R.log.slice(-8).map((x) => `${x.kind}:${x.ok}`)};
    });
    check('узел открывается и закрывается без разрешения ноутбука', own.open.reduce((x, y) => x + y, 0) === 3 && own.shut.every((v) => v === 0), own);
    await honest('открыть просто так');
  }
});
