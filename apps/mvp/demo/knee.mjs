// The hands of the test player at a machine of a vehicle: down on a knee, a
// handle led by the mouse, a whole repair by the moves of the program. Shared by
// the scenes `repair` and `helper`.

const ARROWS = {'→': [1, 0], '↗': [0.71, 0.71], '↑': [0, 1], '↖': [-0.71, 0.71], '←': [-1, 0], '↙': [-0.71, -0.71], '↓': [0, -1], '↘': [0.71, -0.71]};
/** A handle led as a player does it: E held and the mouse the way of the visor's arrow, until the motion is made. */
export function lead(p, at, what) {
  const L = p.R.diag.engine;
  p.look(at()); p.look(at());
  p.must(`${what}: узел даётся взгляду`, !!L.look?.grip || L.look?.what === 'tape', `визор: ${p.visor().join(' / ')}`);
  p.M.input({KeyE: true}); p.wait(0.05);
  for (let i = 0; i < 700 && L.act; i++) { const a = ARROWS[p.R.prompt()?.[1]?.[0]]; if (a) p.M.input({dx: a[0] * 9, dy: -a[1] * 9}); p.M.advance(1 / 60); }
  p.M.input({KeyE: false}); p.wait(0.15);
}
/** Down on a knee before the broken machine of this start. */
export function kneel(p, kind, {tries = 1} = {}) {
  const L = p.R.diag.engine; p.R.refresh();
  const id = p.R.st.forge.repairs.find((r) => r.machine === kind && r.code)?.id, x = L.all.get(id);
  p.given('рядом сломанный узел', !!x, p.R.st.forge.repairs.map((r) => r.id));
  for (let i = 0; i < tries; i++) { p.look(L.middle(x)); p.look(L.middle(x)); if (L.look) break; p.wait(0.3); }
  p.must('визор предлагает взяться за узел', !!L.look && p.visor().length > 0, p.visor().join(' / '));
  p.press('KeyE');
  p.until('игрок присел к узлу', () => L.knee.ready && !L.knee.moving, 4); p.wait(0.4);
  return x;
}
/**
 * The machine `x` is mended by the moves of the program, to the end.
 * `wrong`: this good unit is changed first, in vain, against what the program says. `lies`: the first answer to
 * the program is a wrong one. `each(q)` is told every move before it is made.
 */
export function mend(p, x, {wrong = null, lies = false, each = null, max = 60} = {}) {
  const L = p.R.diag.engine, K = L.kits, r = () => { p.R.refresh(); return L.stateOf(x); }, at = () => L.next(x.id).p, steps = [], C = p.R.data.diag.codes[x.kind];
  const now = () => { const q = r(); return JSON.stringify([q.steps, q.bolts, q.units, q.live, q.a, q.b, q.eye, q.nests, L.hold?.what, K.nests(K.get(L.next(x.id)?.kit) ?? {e: {data: {}}}).map((n) => n?.id + n?.machine)]); };
  const tap = (point, what) => { p.look(point()); p.look(point()); p.must(`ход «${what}» даётся взгляду`, !!L.look, `визор: ${p.visor().join(' / ')}`); p.press('KeyE'); p.wait(0.5); };
  const answer = (q, id) => {
    const k = K.get(q.kit), b = k.screen.buttons.find((y) => y.id === `answer:${id}`);
    p.must('на экране ноутбука есть ответ', !!b, k.screen.buttons.map((y) => y.id)); tap(() => K.sys(k, K.at.screen(b.x + b.w / 2, b.y + b.h / 2)), q.say);
  };
  for (let i = 0; ; i++) {
    const q = L.next(x.id);
    if (!q || q.what === 'none') break;
    p.must('починка когда-то кончается', i < max, steps.slice(-6).join(', '));
    each?.(q);
    if (q.what === 'wait') { p.wait(0.5); continue; }
    const was = now(); steps.push(q.what);
    if (q.what === 'answer') {
      const best = C.ask.answers.reduce((a, c) => (Math.abs(c.flow - x.S.flow) < Math.abs(a.flow - x.S.flow) ? c : a)).id;
      if (lies) { answer(q, C.ask.answers.find((a) => a.id !== best).id); p.wait(1.5); each?.({what: 'lied'}); }
      answer(q, best);
    } else if (q.what === 'probe') { if (q.hold !== 'probe') tap(at, q.say); tap(at, q.say); p.wait(0.8); } else if (['spare', 'tray', 'old', 'fill'].includes(q.what)) tap(at, q.say);
    else if (wrong && q.what === 'pull') {
      const hold = () => L.markSys(x, x.rig.B.units[wrong].hold);
      p.look(hold()); p.look(hold()); p.must(`взгляд на другой детали (${wrong})`, L.look?.unit === wrong, `${JSON.stringify([L.look?.what, L.look?.unit, q.unit])}, визор: ${p.visor().join(' / ')}`);
      lead(p, hold, `вынуть не ту деталь (${wrong})`);
      p.must('вынута другая деталь', r().units[wrong] === 'out', JSON.stringify(r().units)); p.wait(1.2); each?.({what: 'erred'});
      // The program sees that it is a good one; who insists puts it aside and takes the spare.
      const k = K.get(q.kit), nest = p.R.data.forge.machines[x.kind].units.findIndex((u) => u.id === wrong), spare = () => K.sys(k, K.at.spare(nest));
      tap(() => K.sys(k, K.at.tray()), 'снятое на лоток');
      if (K.nests(k)[nest]?.machine !== x.kind) tap(spare, 'обменять запасной');
      tap(spare, 'взять запасной'); lead(p, () => L.markSys(x, x.rig.B.units[wrong].seat), 'новая деталь на место');
      p.must('новая деталь встала', r().units[wrong] === 'new', JSON.stringify(r().units)); wrong = null;
    } else lead(p, at, q.say);
    p.must(`узел слушается руки на шаге «${q.say}»`, now() !== was, `визор говорит «${p.visor().join(' / ')}»`);
  }
  p.R.refresh();
  return steps;
}
