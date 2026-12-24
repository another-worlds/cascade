// Scene 6: the rover is mended and made better.
export default {
  title: 'Ремонт вездехода',
  look: ['apps/mvp/src/region/forge', 'apps/mvp/src/region/diag', 'apps/mvp/src/region/nodes', 'apps/mvp/src/region/squads', 'crates/cascade-core/src/mvp/region/forge', 'crates/cascade-core/src/mvp/region/diag', 'crates/cascade-core/data/mvp-forge', 'crates/cascade-core/data/mvp-nodes'],
  tests: [
    {
      id: 'module-on-rover', name: 'Готовый модуль ставится на вездеход и снимается', start: 'forge_fit',
      look: ['apps/mvp/src/region/forge', 'apps/mvp/src/region/diag', 'crates/cascade-core/src/mvp/region/forge', 'crates/cascade-core/data/mvp-forge.json', 'crates/cascade-core/data/mvp-nodes.json'],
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
      id: 'broken-wheel', name: 'Сломанное колесо чинится по подсказкам узла до конца', start: 'forge_node_wheel', look: ['apps/mvp/src/region/forge/repair.mjs', 'crates/cascade-core/src/mvp/region/forge/repair.rs', 'crates/cascade-core/src/mvp/region/nodes.rs', 'crates/cascade-core/data/mvp-nodes.json'],
      play(p) {
        const F = p.R.forge.repair; p.R.refresh();
        const id = p.R.st.forge.repairs.find((x) => x.machine === 'wheel')?.id;
        p.given('рядом сломанное колесо', !!id, p.R.st.forge.repairs.map((x) => x.id));
        const steps = [];
        for (let i = 0; ; i++) {
          for (let k = 0; k < 80 && (F.next(id)?.busy || (F.knee && F.knee.k < 1)); k++) p.M.advance(0.05);
          const q = F.next(id);
          if (!q) break;
          p.must('починка когда-то кончается', i < 60, steps.slice(-6).join(', '));
          if (q.what === 'wait' || q.what === 'test') { p.wait(0.5); continue; }
          p.look(q.p);
          const n = p.R.log.length, said = p.visor(); steps.push(q.what);
          if (q.what === 'see') p.press('KeyE');
          else { p.M.input({KeyE: true}); for (let k = 0; k < (q.s + 1.5) * 60 && p.R.log.length === n; k++) p.M.advance(1 / 60); p.M.input({KeyE: false}); p.wait(0.1); }
          p.must(`узел слушается руки на шаге «${q.say ?? q.what}»`, p.R.log.length > n && p.R.log.at(-1).ok, `визор говорит «${said.join(' / ')}»`);
        }
        p.R.refresh();
        const [car, part] = id.split('/'), health = p.R.st.vehicles.find((x) => x.id === car)?.parts[part];
        p.must('колесо как новое', health === 100, `здоровье ${health}`);
      },
    },
    {
      id: 'cooler-by-hand', name: 'К охлаждению вездехода можно присесть, открыть крыло и встать', start: 'diag_kit', look: ['apps/mvp/src/region/diag', 'crates/cascade-core/src/mvp/region/diag.rs', 'crates/cascade-core/data/mvp-diag.json', 'apps/mvp/vehicles'],
      play(p) { p.given('нарисован тест', false, [p.visor(), Object.keys(p.R.diag.engine), p.R.diag.engine.next?.([...p.R.diag.engine.all.keys()][0])]); },
    },
    {
      id: 'range', name: 'На тире карабин попадает в мишень, и это не преступление', start: 'forge_range', look: ['apps/mvp/src/region/forge/range.mjs', 'apps/mvp/src/region/forge/targets.mjs', 'crates/cascade-core/src/mvp/region/forge', 'apps/mvp/src/work/fight.mjs'],
      play(p) {
        const st = () => { p.R.refresh(); return p.R.st.forge.range; }, n = st().hits ?? 0;
        if (!p.W.fight.carbine) { p.press('Digit2'); p.wait(0.8); }
        p.must('2 берёт карабин в руки', p.W.fight.carbine, `в руке ${p.hand()?.name ?? 'пусто'}`);
        for (let i = 0; i < 3; i++) { p.look({in: 'works', at: [68.38, 1.4, -58.2]}); p.M.input({Mouse2: true}); p.wait(0.5); p.press('Mouse0', 0.05); p.wait(0.45); }
        p.M.input({Mouse2: false}); p.wait(0.2);
        p.must('три выстрела — три попадания', st().hits - n >= 3, `попаданий ${st().hits - n}, выстрелов ${st().fired}`);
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
