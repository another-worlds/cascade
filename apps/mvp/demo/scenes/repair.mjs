// Scene 6: the rover is mended and made better.

const ARROWS = {'→': [1, 0], '↗': [0.71, 0.71], '↑': [0, 1], '↖': [-0.71, 0.71], '←': [-1, 0], '↙': [-0.71, -0.71], '↓': [0, -1], '↘': [0.71, -0.71]};
/** A handle led as a player does it: E held and the mouse the way of the visor's arrow, until the motion is made. */
function lead(p, at, what) {
  const L = p.R.diag.engine;
  p.look(at()); p.look(at());
  p.must(`${what}: узел даётся взгляду`, !!L.look?.grip, `визор: ${p.visor().join(' / ')}`);
  p.M.input({KeyE: true}); p.wait(0.05);
  for (let i = 0; i < 700 && L.act; i++) { const a = ARROWS[p.R.prompt()?.[1]?.[0]]; if (a) p.M.input({dx: a[0] * 9, dy: -a[1] * 9}); p.M.advance(1 / 60); }
  p.M.input({KeyE: false}); p.wait(0.15);
}
/** Down on a knee before the broken machine of this start. */
function kneel(p, kind) {
  const L = p.R.diag.engine; p.R.refresh();
  const id = p.R.st.forge.repairs.find((r) => r.machine === kind && r.code)?.id, x = L.all.get(id);
  p.given('рядом сломанный узел', !!x, p.R.st.forge.repairs.map((r) => r.id));
  p.look(L.middle(x)); p.look(L.middle(x));
  p.must('визор предлагает взяться за узел', !!L.look && p.visor().length > 0, p.visor().join(' / '));
  p.press('KeyE');
  p.until('игрок присел к узлу', () => L.knee.ready && !L.knee.moving, 4); p.wait(0.4);
  return x;
}
export default {
  title: 'Ремонт вездехода',
  s: 9, // about so many seconds, for the grouping
  look: ['apps/mvp/src/region/forge', 'apps/mvp/src/region/diag', 'apps/mvp/src/region/index.mjs', 'apps/mvp/src/region/nodes', 'apps/mvp/src/region/squads', 'crates/cascade-core/src/mvp/region/forge', 'crates/cascade-core/src/mvp/region/diag', 'crates/cascade-core/data/mvp-forge', 'crates/cascade-core/data/mvp-nodes'],
  tests: [
    {
      id: 'module-on-rover', name: 'Готовый модуль ставится на вездеход и снимается', start: 'forge_fit',
      look: ['apps/mvp/src/region/forge', 'apps/mvp/src/region/diag', 'apps/mvp/src/region/index.mjs', 'crates/cascade-core/data/mvp-forge.json', 'crates/cascade-core/data/mvp-nodes.json'],
      play(p) {
        const F = p.R.forge, on = () => { p.R.refresh(); return p.R.st.forge.fitted; };
        const car = p.R.st.vehicles.find((x) => x.owner === 'player')?.id ?? p.R.vehicles.near(p.R.eyeDir().eye, 6)[0]?.id;
        p.given('рядом стоит вездеход, модуль ещё не на нём', car && !on().length, on());
        p.use(F.fit.pointOf('fit', car), /поставить/, {hold: 1.9});
        p.must('модуль стоит на вездеходе', on().length === 1, 'места для модуля на вездеходе пусты');
        p.must('с модулем вездеход быстрее', p.R.st.forge.bonus?.[`car:${car}`]?.vmax > 1.1, p.R.st.forge.bonus);
        p.use(F.fit.pointOf('off', car), /снять/, {hold: 1.9});
        p.must('модуль снимается обратно', !on().length, 'модуль остался на вездеходе');
      },
    },
    {
      id: 'broken-wheel', name: 'Сломанное колесо чинится руками по ходам ноутбука до конца', start: 'diag_rover_wheel', look: ['apps/mvp/src/region/diag', 'apps/mvp/src/region/nodes', 'crates/cascade-core/src/mvp/region/diag.rs', 'crates/cascade-core/src/mvp/region/forge/repair.rs', 'crates/cascade-core/src/mvp/region/nodes.rs', 'crates/cascade-core/data/mvp-diag.json', 'crates/cascade-core/data/mvp-nodes.json'],
      play(p) {
        const L = p.R.diag.engine, K = L.kits, x = kneel(p, 'wheel'), r = () => { p.R.refresh(); return L.stateOf(x); }, at = () => L.next(x.id).p, steps = [];
        const tap = (point, what) => { p.look(point()); p.look(point()); p.must(`ход «${what}» даётся взгляду`, !!L.look, `визор: ${p.visor().join(' / ')}`); p.press('KeyE'); p.wait(0.5); };
        for (let i = 0; ; i++) {
          const q = L.next(x.id), was = JSON.stringify([r().steps, r().bolts, r().units, r().live, r().a, r().b, r().eye, L.hold?.what]);
          if (q.what === 'none') break;
          p.must('починка когда-то кончается', i < 60, steps.slice(-6).join(', '));
          if (q.what === 'wait') { p.wait(0.5); continue; }
          steps.push(q.what);
          if (q.what === 'answer') {
            const k = K.get(q.kit), {answers} = p.R.data.diag.codes.wheel.ask, want = answers.reduce((a, c) => (Math.abs(c.flow - x.S.flow) < Math.abs(a.flow - x.S.flow) ? c : a)).id, b = k.screen.buttons.find((y) => y.id === `answer:${want}`);
            p.must('на экране ноутбука есть ответ', !!b, k.screen.buttons.map((y) => y.id)); tap(() => K.sys(k, K.at.screen(b.x + b.w / 2, b.y + b.h / 2)), q.say);
          } else if (q.what === 'probe') { if (q.hold !== 'probe') tap(at, q.say); tap(at, q.say); p.wait(0.8); } else if (['spare', 'tray', 'old', 'fill'].includes(q.what)) tap(at, q.say); else lead(p, at, q.say);
          p.must(`узел слушается руки на шаге «${q.say}»`, JSON.stringify([r().steps, r().bolts, r().units, r().live, r().a, r().b, r().eye, L.hold?.what]) !== was, `визор говорит «${p.visor().join(' / ')}»`);
        }
        p.R.refresh();
        const [car, part] = x.id.split('/'), health = p.R.st.vehicles.find((v) => v.id === car)?.parts[part];
        p.must('колесо как новое', health === 100, `здоровье ${health}`);
      },
    },
    {
      id: 'unit-on-its-body', name: 'Узлы висят на той машине, которую видно', start: 'diag_rover_wheel', look: ['apps/mvp/src/region/diag', 'apps/mvp/src/region/vehicles.mjs', 'apps/mvp/src/region/vehicle-models.mjs'],
      play(p) {
        // A spare vehicle comes back as another kind: that is what the starts one after another do.
        for (const id of ['diag_rover_wheel', 'diag_truck_cooler', 'diag_apc_gun', 'diag_rover_battery']) {
          p.start(id); p.wait(0.6);
          const all = [...p.R.diag.engine.all.values()];
          p.given(`у машины есть узлы (${id})`, all.length > 0);
          for (const x of all) {
            const body = p.R.vehicles.byId(x.car)?.m.group;
            let o = x.root ?? x.far; while (o && o !== body) o = o.parent;
            p.must(`узел ${x.id} на своей машине (${id})`, !!o, 'он остался на прежнем кузове, игрок его не видит');
          }
        }
      },
    },
    {
      id: 'cooler-by-hand', name: 'К охлаждению вездехода можно присесть, открыть крыло и встать', start: 'diag_rover_cooler', look: ['apps/mvp/src/region/diag', 'apps/mvp/src/region/nodes', 'crates/cascade-core/src/mvp/region/diag.rs', 'crates/cascade-core/src/mvp/region/forge/repair.rs', 'crates/cascade-core/src/mvp/region/nodes.rs', 'crates/cascade-core/data/mvp-diag.json', 'crates/cascade-core/data/mvp-nodes.json'],
      play(p) {
        const L = p.R.diag.engine, x = kneel(p, 'cooler'), grip = x.rig.B.grip, steps = () => { p.R.refresh(); return L.stateOf(x).steps.slice(); }, was = steps();
        lead(p, () => L.markSys(x, grip.power), 'выключить питание');
        lead(p, () => L.markSys(x, grip.steps[0]), 'поднять крыло');
        p.must('крыло поднято рукой', steps()[0] > was[0], `шаги узла: ${steps()}`);
        p.press('KeyS', 0.2); p.wait(2);
        p.must('игрок снова на ногах', !L.knee.on, `визор: ${p.visor().join(' / ')}`);
      },
    },
    {
      id: 'range', name: 'На тире карабин попадает в ближнюю и дальнюю мишень, и это не преступление', start: 'forge_range', look: ['apps/mvp/src/region/forge/range.mjs', 'apps/mvp/src/region/forge/targets.mjs', 'crates/cascade-core/src/mvp/region/forge', 'apps/mvp/src/work/fight.mjs'],
      play(p) {
        const st = () => { p.R.refresh(); return p.R.st.forge.range; };
        if (!p.W.fight.carbine) { p.press('Digit2'); p.wait(0.8); }
        p.must('2 берёт карабин в руки', p.W.fight.carbine, `в руке ${p.hand()?.name ?? 'пусто'}`);
        for (const [far, at] of [[28, [68.38, 1.4, -58.2]], [8, [48.6, 1.42, -59.75]]]) {
          for (let i = 0; i < 2; i++) { p.look({in: 'works', at}); p.M.input({Mouse2: true}); p.wait(0.5); p.press('Mouse0', 0.05); p.wait(0.45); }
          p.M.input({Mouse2: false}); p.wait(0.2);
          p.must(`оба выстрела на ${far} м попали`, st().fired >= 2 && st().hits === st().fired, `попаданий ${st().hits}, выстрелов ${st().fired}`);
        }
        p.must('за стрельбу в тире не ищут', !Object.values(p.R.st.law?.wanted ?? {}).some((x) => Number(x) > 0), p.R.st.law?.wanted);
      },
    },
    {
      id: 'test-stand', name: 'Стенд прогоняет карабин и показывает его числа', start: 'forge_stand', look: ['apps/mvp/src/region/forge/range.mjs', 'crates/cascade-core/src/mvp/region/forge'],
      play(p) {
        p.use(p.R.forge.range.pointOf('stand'), /поставить на стенд/);
        p.wait(11); p.R.refresh();
        const rows = p.R.st.forge.stand?.rows ?? [];
        p.must('после прогона на стенде видны числа', rows.length >= 4, `строк ${rows.length}; визор: ${p.visor().join(' / ')}`);
      },
    },
  ],
};
