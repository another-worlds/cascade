// Scene 4: freight and work.
export default {
  title: 'Груз и работа',
  s: 9, // about so many seconds, for the grouping
  look: ['apps/mvp/src/work', 'apps/mvp/src/region/net', 'apps/mvp/src/region/vehicles.mjs', 'apps/mvp/src/region/cars', 'crates/cascade-core/src/mvp/economy.rs'],
  tests: [
    {
      id: 'take-contract', name: 'Контракт берётся на доске порта', start: 'city-contracts', look: ['apps/mvp/src/work/terminals.mjs', 'crates/cascade-core/src/mvp/economy.rs'],
      play(p) {
        const mine = () => p.state().contracts.filter((c) => c.status === 'accepted').length, was = mine();
        p.button('city_contracts', '→ Главная станция');
        p.button('city_contracts', 'Принять контракт');
        p.must('контракт принят', mine() === was + 1, `визор: ${p.visor().join(' / ')}`);
      },
    },
    {
      id: 'crate-into-ship', name: 'Ящик лучом с лифта встаёт в ячейку своего корабля', start: 'stage-freight', look: ['apps/mvp/src/work/items.mjs', 'apps/mvp/src/work/index.mjs', 'apps/mvp/src/ship.mjs'],
      play(p) {
        const I = p.M.work.items, eye = () => p.G.eyeWorld(), far = (a) => Math.hypot(...a.map((v, i) => v - eye()[i])), job = p.state().contracts.find((c) => c.status === 'accepted');
        const crate = p.state().items.filter((i) => i.contract === job?.id && i.loc.at === 'place').sort((a, b) => far(I.itemPos(a)) - far(I.itemPos(b)))[0];
        p.given('ящик контракта ждёт на лифте', !!crate);
        p.goTo([12.2, 10], {near: 0.4});
        p.look(I.itemPos(crate)); p.M.input({Mouse0: true}); p.wait(0.1);
        p.must('луч берёт ящик', I.held.id === crate.id, `визор: ${p.visor().join(' / ')}`);
        const cell = p.g.shipFrame.toSys([0.7, -1.875, 5.5]), reel = (d) => { for (let i = 0; i < 40 && Math.abs(I.held.dist - d) > 0.2; i++) p.M.wheel(I.held.dist > d ? 1 : -1); };
        reel(2.5);
        // Behind the open door lies its ramp: round to its end, then up it.
        const f = p.g.frames.station, at = (z) => { const q = f.toLocal(p.g.shipFrame.toSys([0, 0, z])); return [q[0], q[2]]; };
        p.goTo(at(14), {near: 0.3, run: false}); p.hold('KeyW', 0.01); p.look(p.g.shipFrame.toSys([0, -1.4, 5])); p.hold('KeyW', 1.5);
        reel(far(cell)); p.look(cell); p.wait(1.4);
        p.M.input({Mouse0: false}); p.wait(0.3);
        const now = p.state().items.find((i) => i.id === crate.id);
        p.must('ящик стоит в ячейке трюма', now?.loc.at === 'cell', `он ${JSON.stringify(now?.loc)}`);
      },
    },
    {
      id: 'truck-goes', name: 'Грузовик едет, слушается руля и выпускает из кабины', start: 'car-truck', look: ['apps/mvp/src/region/vehicles.mjs', 'apps/mvp/src/region/cars', 'crates/cascade-core/src/mvp/region/vehicle.rs', 'crates/cascade-core/data/mvp-vehicles.json'],
      play(p) {
        const V = p.R.vehicles, car = V.riding?.car, from = car?.pos.slice();
        p.given('игрок за рулём', V.riding?.seat === 0);
        p.hold('KeyW', 3); p.hold(['KeyW', 'KeyD'], 1);
        const went = Math.hypot(...car.pos.map((v, i) => v - from[i]));
        p.must('грузовик проехал несколько метров', went > 4, `проехал ${went.toFixed(1)} м`);
        p.M.input({Space: true}); p.until('тормоз останавливает', () => Math.abs(car.v) < 0.05, 12); p.M.input({Space: false});
        p.press('KeyY');
        p.until('Y выпускает из кабины', () => !V.riding && !p.g.anim && !p.g.pose, 6);
      },
    },
    {
      id: 'loader', name: 'Погрузчик с пульта ставит на грузовик все шесть баков воды', start: 'net-filler', look: ['apps/mvp/src/region/net', 'crates/cascade-core/src/mvp/region/net.rs', 'crates/cascade-core/data/mvp-net.json'],
      play(p) {
        const panel = p.R.net.loaders.panels.find((x) => x.place === 'icework' && x.dock === 'dock_1');
        const st = () => { p.R.refresh(); return p.R.st; }, tanks = () => st().vehicles.find((v) => v.id === 'v_truck1')?.cells.filter(Boolean).length;
        p.given('грузовик пуст', tanks() === 0, tanks());
        p.use(panel.sys, /налить/);
        p.until('погрузчик взялся за работу', () => st().net.ops.length, 3);
        p.until('в грузовике шесть баков, погрузчик закончил', () => tanks() >= 6 && !st().net.ops.length, 90);
      },
    },
    {
      id: 'drill', name: 'Бур откалывает кусок руды, и его можно забрать', start: 'labour-vein', look: ['apps/mvp/src/region/labour', 'crates/cascade-core/src/mvp/region/labour', 'crates/cascade-core/data/mvp-labour.json'],
      play(p) {
        const D = p.R.labour.drill, F = D.faces.find((f) => f.place === 'camp' && p.far(f.spot.pos[0], f.spot.pos[2]) < 3.5) ?? D.faces.find((f) => f.place === 'camp');
        p.given('бур в руках', p.hand()?.kind === 'drill', p.hand()?.name);
        p.until('жила видна кусками', () => F.lumps?.some((l) => !l.gone), 6);
        const l = F.lumps.filter((x) => !x.gone).sort((a, b) => a.res - b.res)[0], u = l.u - Math.sin(l.a) * l.o, v = l.v + Math.cos(l.a) * l.o, at = F.sys.map((o, i) => o + F.rS[i] * u + F.uS[i] * v + F.nS[i] * 0.1);
        p.walk([[F.spot.pos[0] + F.n[0] * 1.7 + F.right[0] * u, F.spot.pos[2] + F.n[2] * 1.7 + F.right[2] * u]]);
        const n = D.D.mined, [lo, hi] = p.R.data.labour.ores[F.good].green;
        let e0 = 0;
        p.look(at); p.M.input({Mouse0: true});
        p.until('кусок отколот', () => D.D.mined > n, 45, () => {
          p.M.lookAt(at);
          const e = D.D.gauge?.energy ?? 0, goal = Math.min(1, Math.max(0.05, 0.5 + ((lo + hi) / 2 - e) * 0.04 - (e - e0) * 0.3)); e0 = e;
          if (Math.abs(goal - D.D.power) > 0.04) p.M.wheel(goal > D.D.power ? -1 : 1);
        });
        p.M.input({Mouse0: false});
        p.until('кусок падает на пол', () => !p.R.hands.store.list?.some((e) => e.fly), 8); p.wait(0.3);
        const chunk = () => p.R.st.person.world.filter((x) => x.kind === 'chunk').map((x) => [x, Math.hypot(...x.pos.map((q, i) => q - p.G.eyeWorld()[i]))]).sort((a, b) => a[1] - b[1])[0];
        p.must('кусок лежит рядом', chunk()?.[1] < 5, chunk() ? `до него ${chunk()[1].toFixed(1)} м` : 'на полу ничего нет');
        const [c, d] = chunk();
        if (d > 2.1) { const q = p.g.frame.toLocal(c.pos), b = p.at(), k = Math.hypot(q[0] - b[0], q[2] - b[2]); p.walk([[q[0] + (b[0] - q[0]) / k * 0.8, q[2] + (b[2] - q[2]) / k * 0.8]]); }
        p.look(c.pos.map((q, i) => q + p.G.frameUp(p.g.frame)[i] * 0.06)); p.press('KeyE'); p.wait(1.3);
        p.must('по E кусок у игрока', !p.R.st.person.world.some((x) => x.id === c.id), `визор: ${p.visor().join(' / ')}`);
      },
    },
  ],
};
