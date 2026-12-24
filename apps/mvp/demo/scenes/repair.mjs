// Scene 6: the rover is mended and made better.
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
      id: 'unit-on-its-body', name: 'Сломанный узел висит на той машине, которую видно', start: 'forge_node_wheel', look: ['apps/mvp/src/region/forge/repair.mjs', 'apps/mvp/src/region/vehicles.mjs', 'apps/mvp/src/region/vehicle-models.mjs'],
      play(p) {
        // The same spare vehicle comes back as another kind: that is what the starts one after another do.
        for (const id of ['forge_node_wheel', 'forge_node_cooler', 'forge_node_gun']) {
          p.start(id); p.wait(0.3);
          for (const x of p.R.forge.repair.cases.values()) {
            const body = p.R.vehicles.byId(x.car)?.m.group;
            let o = x.root; while (o && o !== body) o = o.parent;
            p.must(`узел ${x.id} на своей машине (${id})`, !!o, 'он остался на прежнем кузове, игрок его не видит');
          }
        }
      },
    },
    {
      id: 'cooler-by-hand', name: 'К охлаждению вездехода можно присесть, открыть крыло и встать', start: 'diag_kit', look: ['apps/mvp/src/region/diag', 'crates/cascade-core/src/mvp/region/diag.rs', 'crates/cascade-core/data/mvp-diag.json', 'apps/mvp/vehicles'],
      play(p) {
        const L = p.R.diag.engine, eye = p.G.eyeWorld(), far = (y) => Math.hypot(...L.middle(y).map((v, i) => v - eye[i])), x = [...L.all.values()].sort((a, b) => far(a) - far(b))[0];
        p.given('рядом узел охлаждения', !!x && far(x) < 2.5);
        p.must('визор предлагает присесть к узлу', p.says(/присесть/), p.visor().join(' / '));
        p.press('KeyE');
        p.until('игрок присел к узлу', () => L.knee.ready && !L.knee.moving, 4); p.wait(0.4);
        const grip = x.rig.B.grip, steps = () => { p.R.refresh(); return L.stateOf(x).steps.slice(); }, was = steps();
        // E held and the mouse the way of the arrow on the visor, until the motion is made.
        const lead = (at, what) => {
          p.look(at()); p.look(at());
          p.must(`${what}: узел даётся взгляду`, !!L.look?.grip, `визор: ${p.visor().join(' / ')}`);
          p.M.input({KeyE: true}); p.wait(0.05);
          for (let i = 0; i < 700 && L.act; i++) { const a = {'→': [1, 0], '←': [-1, 0], '↑': [0, 1], '↓': [0, -1]}[p.R.prompt()?.[1]?.[0]]; if (a) p.M.input({dx: a[0] * 9, dy: -a[1] * 9}); p.M.advance(1 / 60); }
          p.M.input({KeyE: false}); p.wait(0.15);
        };
        lead(() => L.markSys(x, grip.power), 'выключить питание');
        lead(() => L.markSys(x, grip.steps[0]), 'поднять крыло');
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
