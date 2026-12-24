// What a player does in the works «Север», step by step, with real input
// (walking, looking, E, the wheel, the mouse): the big bench, the firing lane
// next door, the test stand, a module, a service box of a vehicle. The bots
// share it: route-forge.mjs runs all of it, the bot of the story «Из камня в
// ствол» calls `bench(B)` and `range(B)` after its own road.
//
//   import {install, enter, bench, range, stand} from './forge-steps.mjs';
//   await install(B);          // once a page: gives it `__bot.forge`
//   await enter(B);            // on foot from the yard to the bench's screen
//   const a = await bench(B);  // two own ingots with the player → the carbine
//                              // in the hands; a.own, a.wallet, a.story
//   const b = await range(B);  // from the bench to the lane, three hits
//
// `B` is what region-bot's `runBot` gives to a story: {ev, log, shot}. A step
// that fails throws with what the visor said. Nothing here needs a stage of
// the debugger: the ingots may lie in the pack, in the hand or on the belt.

/** Put the hands of this file into the page: `__bot.forge`. */
export const install = (B) => B.ev(installForge);

/** From the yard on foot through the lock and the crew's room to the screen. */
export const enter = (B) => run(B, IN);
/** The carbine out of two own ingots, by hand; it ends in the hands. */
export async function bench(B) { await run(B, BENCH); return end(B); }
/** From the bench to the lane, three bolts into the target. */
export async function range(B) { await run(B, LANE); const r = await one(B, 'three shots', 'fire', [68.38, 1.4, -58.2], 3); await B.shot?.('target'); return {...r, ...(await end(B))}; }
/** From the lane to the stand and the measured numbers. */
export async function stand(B) { await one(B, 'holster', 'holster'); await run(B, STAND); const r = await one(B, 'measured', 'rows'); await B.shot?.('stand'); await one(B, 'off the stand', 'stand'); return {...r, ...(await end(B))}; }

const end = async (B) => ({...(await one(B, 'in the hands', 'hands')), ...(await one(B, 'sums', 'sums'))});

/** One step in the page: a name for the log, a function of `__bot.forge`, its arguments. */
export async function one(B, name, fn, ...a) {
  const r = (await B.ev(([f, x]) => window.__bot.forge[f](...x), [fn, a])) ?? {};
  B.log?.(name, r);
  if (r.failed) throw new Error(`${name}: ${r.failed}`);
  return r;
}
/** Steps one after another; `['shot', name]` is a picture. */
export async function run(B, steps) { let r = {}; for (const [name, ...s] of steps) if (name === 'shot') await B.shot?.(s[0]); else r = await one(B, name, ...s); return r; }

/** The works' own metres: the yard, the lock, the crew's room, the fitters' room. */
export const IN = [
  ['into the works', 'walk', [[52, 0, -4], [52, 0, -14.6], [52, 0, -24], [52, 0, -31.4], [52, 0, -35], [52.2, 0, -40.8], [60, 0, -41.2], [67.5, 0, -41.4]], {tol: 0.3, max: 240}],
];
export const BENCH = [
  ['before the screen', 'near', [67.5, 0, -41.4]],
  ['the carbine', 'press', 'works_forge', 'r:carbine'], ['shot', 'units'],
  ['order', 'press', 'works_forge', 'go'],
  ['to the hopper', 'walk', [[67.3, 0, -43], [67.35, 0, -45.6]], {tol: 0.12}],
  ['ingot 1', 'use', 'hopper'], ['shot', 'hopper'],
  ['ingot 2', 'use', 'hopper'],
  ['start', 'use', 'start'],
  ['cutting', 'advance', 6], ['a look at the machine', 'lookAt', [68.5, 1.3, -46.75]], ['shot', 'machine'],
  ['the body is made', 'wait', 'body'],
  ['at the vice', 'walk', [[67.42, 0, -44.95]], {tol: 0.08}],
  ['body', 'seat', 'body'], ['shot', 'body'],
  ['coil', 'seat', 'coil'],
  ['the barrel is made', 'wait', 'barrel'],
  ['barrel', 'seat', 'barrel'],
  ['cell', 'seat', 'cell'],
  ['sight', 'seat', 'sight'], ['shot', 'assembled'],
  ['check', 'use', 'whole'], ['lamps', 'advance', 0.8], ['shot', 'ready'],
  ['take', 'use', 'whole'],
];
export const LANE = [['to the range', 'walk', [[64, 0, -46], [63, 0, -52.4], [38, 0, -52.6], [38, 0, -56], [39.35, 0, -58.2]], {tol: 0.15}], ['shot', 'range']];
export const STAND = [
  ['to the stand', 'walk', [[38, 0, -56], [38, 0, -52.4], [56, 0, -52.0]], {tol: 0.15}],
  ['on the stand', 'stand'], ['the run', 'advance', 5], ['shot', 'stand-run'], ['to the end', 'advance', 6],
];

/* eslint-disable no-undef */
/** Runs in the page. */
export function installForge() {
  const M = window.__mvp, G = M.game, g = G.g, R = M.region, F = R.forge;
  // Doors move with the picture: it is placed although nothing is drawn.
  const wait = (s) => { for (let t = s; t > 1e-6; t -= 0.1) { M.advance(Math.min(0.1, t)); const c = G.camera(); M.view.place?.(c.eye, c.q, G.ship, g.t); } };
  const key = (code, hold = 0.06) => { M.input({[code]: true}); M.advance(hold); M.input({[code]: false}); M.advance(0.06); };
  const works = () => g.frames.works;
  const st = () => { R.refresh(); return R.st.forge; };
  const order = () => st().bench.order;
  const story = () => (R.st.story?.list ?? []).find((s) => s.id === 'forge');
  const facts = (kind) => R.log.filter((x) => x.kind === kind).length;
  const why = () => JSON.stringify(M.visorLines?.() ?? g.toast ?? null);
  const at = () => g.body.pos.map((x) => +x.toFixed(2));
  /** On the knee, if he goes down now. */
  const settled = () => { for (let i = 0; i < 80 && F.repair.knee && F.repair.knee.k < 1; i++) M.advance(0.05); M.advance(0.05); return null; };
  const S = {
    /** On foot over points in the works' metres. */
    walk: (pts, o = {}) => {
      const t0 = g.t;
      M.autopilot.walk(pts.map((p) => ({frame: 'works', p})), {run: true, timeout: 600, ...o});
      while (!M.autopilot.done && g.t - t0 < (o.max ?? 120)) wait(0.1);
      const w = M.autopilot.status()?.failed;
      return w || !M.autopilot.done ? {failed: `walk to ${JSON.stringify(pts.at(-1))}: ${w ?? 'too long'} at ${g.frame.id} ${at()} ${why()}`} : {t: +(g.t - t0).toFixed(1), at: at()};
    },
    /** There already, or the last steps to it. */
    near: (p) => (g.frame.id === 'works' && Math.hypot(g.body.pos[0] - p[0], g.body.pos[2] - p[2]) < 0.6 ? {at: at()} : S.walk([p], {tol: 0.15})),
    press: (term, id) => {
      const p = R.screens.pointOf(term, id);
      if (!p) return {failed: `no button ${id}: ${R.screens.buttons(term)}`};
      M.lookAt(p); M.advance(0.12);
      const said = M.visorLines?.();
      key('KeyE'); M.advance(0.3);
      return {button: id, said, note: R.screens.byId[term].note?.text ?? null};
    },
    use: (what, slot, i) => {
      const p = F.bench.pointOf(what, slot, i);
      if (!p) return {failed: `no point ${what} ${slot ?? ''}`};
      M.lookAt(p); M.advance(0.1);
      const seen = F.bench.look?.what, pr = R.prompt?.(), next = F.bench.next?.();
      key('KeyE'); M.advance(0.5);
      return {seen, next, prompt: pr, need: order()?.need?.map((n) => `${n.have}/${n.g}`), phase: order()?.phase ?? null};
    },
    lookAt: (p) => { M.lookAt(works().toSys(p)); M.advance(0.1); return {}; },
    phase: () => ({phase: order()?.phase ?? null, parts: order()?.parts.map((p) => `${p.slot}:${p.state}`)}),
    wait: (slot, max = 40) => { const t = g.t; while (g.t - t < max) { const p = order()?.parts.find((x) => x.slot === slot); if (p && !['wait', 'making'].includes(p.state)) return {slot, t: +(g.t - t).toFixed(1)}; M.advance(0.25); } return {failed: `${slot} not made`}; },
    ready: (phase, max = 60) => { const t = g.t; while (g.t - t < max && order()?.phase !== phase) M.advance(0.25); return order()?.phase === phase ? {t: +(g.t - t).toFixed(1)} : {failed: `not ${phase}: ${JSON.stringify(order())?.slice(0, 200)}`}; },
    /** Hold E on a point of the bench. */
    hold: (what, slot, s) => {
      const p = F.bench.pointOf(what, slot);
      if (!p) return {failed: `no point ${what} ${slot ?? ''}`};
      M.lookAt(p); M.advance(0.12);
      const pr = R.prompt?.();
      M.input({KeyE: true}); M.advance(s); M.input({KeyE: false}); M.advance(0.3);
      const last = R.log.at(-1);
      return {prompt: pr, act: last && `${last.kind} ${last.ok ? 'ok' : last.reason}`, hand: R.st.person?.hand?.name ?? null};
    },
    /** Hold E on a vehicle's side: the module on or off. */
    mount: (what, car) => {
      const p = F.fit.pointOf(what, car);
      if (!p) return {failed: `no place on ${car}`};
      M.lookAt(p); M.advance(0.12);
      const pr = R.prompt?.(), seen = F.fit.look?.what;
      M.input({KeyE: true}); M.advance(1.9); M.input({KeyE: false}); M.advance(0.3);
      const f = st().fitted.map((x) => `${x.name} ${x.target}`), last = R.log.at(-1);
      return {seen, prompt: pr, act: last && `${last.kind} ${last.ok ? 'ok' : last.reason}`, fitted: f, bonus: st().bonus};
    },
    advance: (s) => { M.advance(s); return {next: F.bench.next?.()}; },
    /** Take a part, turn it with the wheel, bring it to the seat with the dot. */
    seat: (slot) => {
      const t = g.t, b = F.bench;
      for (let i = 0; i < 60 && !b.pointOf('part', slot); i++) M.advance(0.05);
      const next = b.next?.();
      M.lookAt(b.pointOf('part', slot)); M.advance(0.12); key('KeyE');
      if (b.held?.slot !== slot) return {failed: `did not take ${slot}: ${JSON.stringify(b.look && {what: b.look.what, slot: b.look.slot})} ${JSON.stringify(order()?.parts.map((p) => `${p.slot}:${p.state}`))} ${why()}`};
      let notches = 0;
      while (Math.abs(b.held?.want ?? 0) > 8 && notches < 24) { M.wheel(Math.sign(b.held.want)); M.advance(0.08); notches++; }
      M.lookAt(b.pointOf('seat', slot));
      for (let i = 0; i < 40 && order().parts.find((p) => p.slot === slot).state === 'tray'; i++) M.advance(0.05);
      const p = order().parts.find((x) => x.slot === slot);
      if (p.state === 'tray') return {failed: `${slot} did not snap: ${JSON.stringify(b.held && {e: b.held.e, turn: b.held.turn})} ${why()}`};
      for (let n = 0; n < p.fix; n++) {
        M.advance(0.2);
        const i = [...Array(p.fix).keys()].find((k) => !(order().parts.find((x) => x.slot === slot).fixed > k));
        M.lookAt(b.pointOf('fix', slot, i)); M.advance(0.12);
        const need = F.data.parts[p.id].fix[i].s;
        M.input({KeyE: true});
        // Let go in the green part of the scale.
        for (let k = 0; k < 90 && (b.fast?.t ?? 0) / need < 0.86; k++) M.advance(1 / 60);
        M.input({KeyE: false}); M.advance(0.1);
      }
      const q = order().parts.find((x) => x.slot === slot);
      return q.state === 'fixed' ? {slot, next, notches, lead: +q.lead.toFixed(2), fine: `${q.fine}/${q.fix}`, t: +(g.t - t).toFixed(1)} : {failed: `${slot} is ${q.state} ${q.fixed}/${q.fix}: ${why()}`};
    },
    /** Aim with the right button and fire bolts one by one at a point of the works. */
    fire: (to, n = 3) => {
      const pistol = R.st.person?.hand?.kind === 'pistol';
      if (!pistol && !R.W.fight.carbine) { key('Digit2'); M.advance(0.7); }
      const out = [];
      for (let i = 0; i < n; i++) {
        M.lookAt(works().toSys(to)); M.input({Mouse2: true}); M.advance(0.5);
        const f0 = st().range.fired;
        key('Mouse0', 0.05); M.advance(0.45);
        const r = st().range;
        if (r.fired === f0) return {failed: `shot ${i + 1} did not leave: ${why()} ${JSON.stringify(R.W.fight.data?.fighter ?? null)}`};
        out.push(r.shots.at(-1)?.ring ?? 'miss');
      }
      M.input({Mouse2: false}); M.advance(0.3);
      const r = st().range;
      return {rings: out, hits: r.hits, fired: r.fired, group_cm: r.group_cm, battery: pistol ? R.st.forge.pistol_battery : R.W.fight.data?.fighter?.battery, wanted: Math.max(0, ...Object.values(R.st.law?.wanted ?? {}).map(Number))};
    },
    holster: () => { if (R.W.fight.carbine) key('Digit2'); M.advance(0.5); return {carbine: R.W.fight.carbine}; },
    stand: () => {
      M.lookAt(F.range.pointOf('stand')); M.advance(0.15);
      const pr = R.prompt?.();
      key('KeyE'); M.advance(0.4);
      return {prompt: pr, stand: st().stand && {name: st().stand.name, done: st().stand.done}, note: why()};
    },
    rows: () => ({rows: st().stand?.rows?.map((r) => `${r.name}: ${r.factory} → ${r.measured} ${r.unit}`)}),
    /** Press or hold E on a place of a broken unit's mechanism (repair.pointOf) until its work is done. */
    box: (id, what, k, hold = 0) => {
      const p = settled(id) ?? F.repair.pointOf(id, what, k);
      if (!p) return {failed: `no mechanism ${id}: ${JSON.stringify([...F.repair.cases.keys()])}`};
      M.lookAt(p); M.advance(0.12);
      const pr = R.prompt?.(), seen = F.repair.look?.what;
      if (!hold) key('KeyE'); else { M.input({KeyE: true}); M.advance(hold + 0.15); M.input({KeyE: false}); M.advance(0.1); }
      const c = st().repairs.find((x) => x.id === id), last = R.log.at(-1);
      return {seen, prompt: pr, act: last && `${last.kind} ${last.ok ? 'ok' : last.reason}`, a: c?.a, b: c?.b, live: c?.live, steps: c?.steps, units: c?.units, health: c?.health, next: F.repair.next(id)?.say};
    },
    /** The next move that the mechanism wants, done with E on its handle: looked at, opened, measured, the bad unit out, a new one in, shut. */
    move: (id, {push = 0} = {}) => {
      settled(id);
      for (let i = 0; i < 80 && F.repair.next(id)?.busy; i++) M.advance(0.05);
      const q = F.repair.next(id);
      if (!q) return {over: true, say: F.repair.cases.get(id)?.done ? 'mended' : 'gone'};
      if (q.what === 'wait' || q.what === 'test') { M.advance(0.5); return {what: q.what, say: q.say}; }
      // With `--mouse` the right button frees the dot as soon as one is down (hands/free.mjs): the look stands, the whole machine and the tester are in the picture.
      const free = () => { if (!window.__freeMouse) return false; if (R.free.offered && !R.free.on) { key('Mouse2'); M.advance(1.2); } return R.free.on; };
      const dot = (p) => { for (let i = 0; i < 4; i++) { const w = R.free.onView(p); if (!w || Math.max(Math.abs(w[0]), Math.abs(w[1])) > 0.97) return false; M.input({dx: (w[0] - R.free.x) * innerWidth / 2, dy: -(w[1] - R.free.y) * innerHeight / 2}); M.advance(0.05); } return true; };
      let edge = null;
      if (free()) { if (!dot(q.p)) return {what: q.what, failed: `${id}: ${q.what} ${q.say} is not on the picture: ${JSON.stringify(R.free.onView(q.p))}`}; const c = R.vehicles.byId(id.split('/')[0]), x = F.repair.cases.get(id), w = [...(x.whole ?? []), ...(x.beside ?? [])].map((p) => R.free.onView(R.vehicles.toSys(c.id, p)) ?? [9, 9]); edge = [0, 1].map((i) => +Math.max(...w.map((v) => Math.abs(v[i]))).toFixed(2)); } else M.lookAt(q.p);
      M.advance(0.12);
      const pr = R.prompt?.(), seen = F.repair.look?.what, t = g.t, n = R.log.length;
      if (q.what === 'see') key('KeyE');
      else {
        M.input({KeyE: true});
        for (let i = 0; i < 240 && R.log.length === n && t + q.s + 1.4 > g.t; i++) { if (push) { const w = F.repair.act; if (w) { g.head.yaw -= w.tan[0] * push * 0.0022; g.head.pitch += w.tan[1] * push * 0.0022; } } M.advance(1 / 60); }
        M.input({KeyE: false}); M.advance(0.1);
      }
      const last = R.log.at(-1), hit = R.log.length > n;
      const out = {what: q.what, say: q.say, seen, prompt: pr?.[0], ...(edge ? {edge, fov: +M.view.camera.fov.toFixed(0)} : {}), did: hit ? `${last.kind.replace('forge_repair_', '')} ${last.ok ? 'ok' : last.reason}` : 'nothing', s: +(g.t - t).toFixed(2)};
      return hit && last.ok ? out : {...out, failed: `${id}: ${JSON.stringify(out)} ${why()}`};
    },
    /** E held down and nothing else: how far the mechanism goes by itself. */
    alone: (id, s) => {
      settled(id);
      const n = R.log.length;
      M.input({KeyE: true}); for (let i = 0; i < s * 60; i++) M.advance(1 / 60); M.input({KeyE: false}); M.advance(0.2);
      return {did: R.log.slice(n).map((x) => `${x.kind.replace('forge_repair_', '')} ${x.ok ? 'ok' : x.reason}`), next: F.repair.next(id)?.say};
    },
    /** A motion out of its order: what the mechanism answers. */
    wrong: (id) => {
      const q = F.repair.next(id), c = st().repairs.find((x) => x.id === id), node = F.data.nodes.kinds[c.machine], n = c.steps.reduce((x, y) => x + y, 0), M1 = node.steps.flatMap((x) => Array(x.n).fill(x));
      const r = R.act('forge_repair_step', {id, step: M1.at(-1).id}, null, 3.2, {quiet: true}), after = st().repairs.find((x) => x.id === id);
      return {asked: M1.at(-1).id, before: n, ok: r.ok, reason: r.reason, same: JSON.stringify(after.steps) === JSON.stringify(c.steps), next: q?.say};
    },
    repairs: () => ({list: st().repairs.map((r) => `${r.id} ${r.machine} ${r.health}`), at: at(), boxes: [...F.repair.cases.keys()]}),
    /** What the two readings mean, by the table a player reads on the mechanism. */
    cause: (id) => { const c = st().repairs.find((x) => x.id === id), m = F.data.machines[c.machine], q = m.causes.find((x) => x.a === c.a && x.b === c.b); return q ? {cause: q.id, bolts: m.units.find((u) => u.id === q.id).bolts, s: m.units.find((u) => u.id === q.id).s} : {failed: `the readings ${c.a}/${c.b} fit nothing`}; },
    car: (id) => { const v = R.st.vehicles?.find((x) => x.id === id); return v ? {parts: v.parts, name: v.name} : {failed: `no car ${id}`}; },
    /** Read the pages of the bench's screen: a line that is cut or leaves its field is named. */
    texts: (pages) => {
      const t = R.screens.byId.works_forge, ui = t.panel.ui, bad = [], was = {...t.st};
      let n = 0;
      for (const [name, set] of Object.entries(pages)) {
        t.st.recipe = null; Object.assign(t.st, structuredClone(set)); t.note = null;
        ui.audit = []; R.screens.buttons('works_forge');
        for (const a of ui.audit) { n++; if (a.cut || a.x0 < a.field[0] - 1 || a.x1 > a.field[2] + 1) bad.push(`${name}: ${a.s} (${Math.round(a.x0)}…${Math.round(a.x1)}, ${Math.round(a.size)})`); }
      }
      ui.audit = null; for (const k of Object.keys(t.st)) delete t.st[k]; Object.assign(t.st, was);
      return {lines: n, bad};
    },
    hands: () => { const p = R.st.person ?? {}; return {hand: p.hand?.name ?? p.hands?.name ?? null, sling: p.sling?.name ?? null, gun: st().gun, own: st().gun_parts}; },
    sums: () => { const s = JSON.parse(M.core.state()); return {wallet: s.wallet, sum: s.money_sum, far: R.log.filter((x) => x.ok && x.d != null && x.d > x.reach + 0.4), story: story() && {step: story().step, status: story().status, steps: story().steps?.map((x) => x.done)}}; },
    facts,
    eval: (code) => { const r = new Function('M', 'R', 'F', 'g', 'works', 'key', `return (${code});`)(M, R, F, g, works, key); return typeof r === 'object' && r ? r : {r}; },
  };
  (window.__bot ??= {}).forge = S;
}
/* eslint-enable no-undef */
