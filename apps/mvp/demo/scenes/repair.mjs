// Scene 6: the rover is mended and made better.

import {kneel, lead, mend} from '../knee.mjs';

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
        const x = kneel(p, 'wheel');
        mend(p, x);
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
        p.press('KeyC', 0.2); p.wait(2);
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
