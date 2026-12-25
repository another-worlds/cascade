// Scene 1: the flat and the city.
export default {
  title: 'Квартира и город',
  s: 9, // about so many seconds, for the grouping
  look: ['apps/mvp/src/home.mjs', 'apps/mvp/src/lorville.mjs', 'apps/mvp/src/places.mjs', 'apps/mvp/models/hub.json', 'apps/mvp/models/lorville.json', 'crates/cascade-core/data/mvp-places.json'],
  tests: [
    {
      id: 'out-of-flat', name: 'Из квартиры можно выйти: дверь, лифт вниз, двор', start: 'city-home-wake',
      play(p) {
        const H = p.M.places.city.home, home = p.M.home;
        p.goTo(H.paths.door[0]);
        p.use({in: 'city', at: H.door.panel}, /открыть дверь/);
        p.until('дверь квартиры открывается', () => home.st.door > 0.99, 4);
        p.walk(H.paths.lift, {road: 'из квартиры в лифт'});
        p.must('игрок стоит в кабине лифта', home.inCar(), p.at());
        p.M.look(-90, -6); p.wait(0.1);
        p.must('визор предлагает лифт вниз', p.says(/лифт вниз/), p.visor().join(' / '));
        p.press('KeyE');
        p.until('лифт приезжает вниз', () => home.st.lift.at === 0 && home.st.lift.phase === 'idle', 40);
        p.must('игрок приехал вместе с лифтом', Math.abs(p.at()[1] - 20) < 0.3, `высота ${p.at()[1].toFixed(1)}`);
        p.walk(H.walk_down.slice(1), {road: 'из подъезда во двор'});
      },
    },
    {
      id: 'city-ways', name: 'Из двора есть дорога ко всем экранам, магазинам, хранилищам, поезду и ангарам', start: 'city-court',
      play(p) {
        const to = {'к поезду': [59.4, -71.6], 'к воротам': [-80.5, -16.6], 'на площадку ангара А1': [3.5, 68], 'на площадку ангара А2': [73.5, 68]};
        for (const s of p.R?.data.shops?.shops ?? []) if (s.place === 'city') to[`к магазину ${s.id}`] = s.stand.at;
        for (const h of p.R?.stores.data?.hatches ?? []) if (h.place === 'city' && h.pos[1] === 20) { const a = h.yaw * Math.PI / 180; to[`к хранилищу «${h.name}»`] = [h.pos[0] - Math.sin(a) * 1.4, h.pos[2] - Math.cos(a) * 1.4]; }
        // The screens of this floor; those of the storey of boxes have a floor of their own and a test of their own (storey-ways).
        for (const t of p.M.places.city.terminals.filter((x) => (x.floor ?? 20) === 20)) { const l = p.M.work.terminals.byId[t.id], c = l?.center ?? t.pos, n = l?.n ?? t.facing ?? [0, 0, 1], d = l ? 1.25 : 1.6; to[`к экрану «${t.name}»`] = [c[0] + n[0] * d, c[2] + n[2] * d]; }
        for (const [name, at] of Object.entries(to)) p.open(name, at);
      },
    },
    {
      id: 'storey-ways', name: 'С этажа боксов есть дорога в холл: к терминалу кораблей, к платформе, к вещам и к лифту вниз', start: 'city-storey-mouth',
      look: ['apps/mvp/src/hangars.mjs', 'apps/mvp/models/storey.json', 'crates/cascade-core/data/mvp-hangars.json', 'crates/cascade-core/data/mvp-places.json'],
      play(p) {
        const post = p.M.region.screens.byId.ships_hall;
        p.given('в холле есть терминал кораблей', !!post);
        p.open('к терминалу кораблей', [post.center[0] + post.n[0] * 1.25, post.center[2] + post.n[2] * 1.25]);
        p.open('к двери платформы', [37, -8.9]);
        p.open('к лифту в личный ангар', [47.6, -26.8]);
        for (const h of p.R?.stores.data?.hatches ?? []) if (h.place === 'city' && h.pos[1] < 0 && h.pos[1] > -60) { const a = h.yaw * Math.PI / 180; p.open(`к хранилищу «${h.name}»`, [h.pos[0] - Math.sin(a) * 1.4, h.pos[2] - Math.cos(a) * 1.4]); }
      },
    },
    {
      id: 'deep-ways', name: 'В личном ангаре есть дорога от лифта ко всему: к судну, терминалу, верстаку, вещам, грузовому лифту', start: 'city-own-balcony',
      look: ['apps/mvp/src/hangars.mjs', 'apps/mvp/src/hangars', 'apps/mvp/models/deep.json', 'crates/cascade-core/data/mvp-hangars.json', 'crates/cascade-core/data/mvp-places.json'],
      play(p) {
        const below = p.M.places.city.terminals.filter((x) => x.floor !== undefined && x.floor < -60), post = p.M.region.screens.byId.ships_home;
        p.given('внизу есть экраны', below.length > 0 && !!post);
        p.open('к терминалу кораблей', [post.center[0] + post.n[0] * 1.25, post.center[2] + post.n[2] * 1.25]);
        p.open('к судну на платформе', [32.9, -64.3]);
        p.open('к местам судов', [0.3, -70]);
        for (const h of p.R?.stores.data?.hatches ?? []) if (h.place === 'city' && h.pos[1] < -60) { const a = h.yaw * Math.PI / 180; p.open(`к хранилищу «${h.name}»`, [h.pos[0] - Math.sin(a) * 1.4, h.pos[2] - Math.cos(a) * 1.4]); }
        for (const t of below) { const l = p.M.work.terminals.byId[t.id], c = l?.center ?? t.pos, n = l?.n ?? t.facing ?? [0, 0, 1], d = l ? 1.25 : 1.6; p.open(`к экрану «${t.name}» (${t.id})`, [c[0] + n[0] * d, c[2] + n[2] * d]); }
      },
    },
    {
      id: 'own-car-lift', name: 'Грузовой лифт личного ангара поднимает «Сурка», и в него можно сесть', start: 'city-own-lift',
      look: ['apps/mvp/src/hangars/freight.mjs', 'apps/mvp/src/work/terminals.mjs', 'apps/mvp/src/region/vehicles.mjs', 'crates/cascade-core/src/mvp/hangars/freight.rs'],
      play(p) {
        const V = p.R.vehicles, car = () => V.byId('own_rover'), plate = () => p.M.hangars.deep.freight.st;
        p.look(p.M.work.terminals.rowPoint('city_cargo_b1', 0)); p.press('KeyE'); p.wait(0.4);
        p.must('плита должна пойти', plate().rail > 0 || plate().y > 0);
        p.until('плита должна вернуться с машиной', () => !plate().on && !(car().flags & V.FLAG.hidden), 30);
        p.open('к двери водителя', [87.4, -65.0]); p.put([87.4, -160.3, -65.0]);
        p.look(V.toSys('own_rover', V.handle(car(), 0))); p.press('KeyE'); p.wait(2);
        p.must('водитель должен сидеть за рулём', V.riding?.id === 'own_rover' && V.riding.seat === 0, String(p.M.visorLines()));
      },
    },
    {
      id: 'own-car-bay', name: 'Машина въезжает по рампе в корабль, замки её держат, из неё можно выйти', start: 'city-own-ramp',
      look: ['apps/mvp/src/ship.mjs', 'apps/mvp/src/region/vehicles.mjs', 'crates/cascade-core/src/mvp/stern.rs', 'crates/cascade-core/src/mvp/region/vehicle'],
      play(p) {
        const V = p.R.vehicles, z = () => p.G.shipLocal(V.byId('own_rover').pos)[2];
        p.until('машина должна въехать в трюм', () => z() < 6.4, 25, () => p.M.input({KeyW: V.byId('own_rover').v < 1.8}));
        p.M.input({KeyW: false}); p.hold('Space', 1);
        p.until('замки палубы должны взять машину', () => V.st('own_rover')?.held === 'ship', 4);
        p.press('KeyY'); p.wait(2);
        p.must('водитель должен выйти на палубу трюма', p.g.frame.id === 'ship' && Math.abs(p.g.body.pos[1] + 2.5) < 0.05, `${p.g.frame.id} ${p.g.body.pos.map((v) => v.toFixed(1))}`);
        p.look(p.g.shipFrame.toSys([-2.0, -1.25, 8.67]));
      },
    },
    {
      id: 'map-lifts', name: 'Карта знает лифты под портом и ведёт через них от ангара А1 в личный ангар', start: 'city-own-balcony',
      look: ['apps/mvp/src/wrist/map/walk.mjs', 'apps/mvp/src/wrist/map/town.mjs', 'crates/cascade-core/data/mvp-places.json'],
      play(p) {
        const w = p.g.devices.wrist;
        p.press('KeyM'); p.wait(0.5);
        for (let i = 0; i < 900 && !w.map.volume.has('city'); i++) { p.M.advance(1 / 30); w.map.prepare(8); }
        const walk = w.X.towns.get('city').walk, ends = walk.anchors.filter((a) => a.kind === 'lift').map((a) => a.name);
        for (const name of ['Палуба · ангары', 'Холл · этаж боксов', 'Холл · хаб', 'Личный ангар']) p.must(`на карте есть лифт «${name}»`, ends.includes(name), ends.join(', '));
        const way = walk.find([2, 20, 66], [44.5, -160.3, -45.5]);
        p.must('дорога идёт через два лифта', way?.legs?.filter((l) => l.kind === 'lift').length === 2, way ? way.legs.map((l) => l.kind).join(' ') : 'дороги нет');
      },
    },
    {
      id: 'city-screens', name: 'Каждый экран города отвечает тому, кто стоит перед ним', start: 'city-contracts',
      look: ['apps/mvp/src/work/terminals.mjs', 'apps/mvp/src/lorville.mjs', 'apps/mvp/models/lorville.json', 'crates/cascade-core/data/mvp-places.json'],
      play(p) {
        // The seven names that the city keeps for the gameplay.
        for (const id of ['city_contracts', 'city_shop', 'city_rent', 'city_repair', 'city_cargo', 'city_cargo_h1', 'city_cargo_h2']) {
          p.start(id.replaceAll('_', '-'));
          const t = p.M.work.terminals.byId[id];
          if (!t) { p.must(`грузовой лифт ${id} на месте`, p.M.places.city.terminals.some((x) => x.id === id)); continue; }
          p.must(`экран «${t.name}» перед глазами откликается`, p.M.work.terminals.focus?.t.id === id, `визор: ${p.visor().join(' / ') || 'молчит'}`);
        }
      },
    },
    {
      id: 'map-key', name: 'M открывает карту и тому, кто давно стоит на месте', start: 'city-court', look: ['apps/mvp/src/wrist', 'apps/mvp/src/hints.mjs', 'apps/mvp/src/nav.mjs'],
      play(p) {
        const w = p.g.devices.wrist, idle = p.M.hints.idle;
        if (idle) { idle.last = p.g.t - 60; idle.lastNudge = -1e9; p.wait(0.2); }
        p.press('KeyM'); p.wait(0.5);
        p.must('браслет открыт на странице карты', w.open && w.page === 2, w.open ? `открыта страница ${w.page}` : 'браслет закрыт');
        p.press('Tab'); p.wait(0.4);
        p.must('Tab убирает браслет', !w.open);
      },
    },
  ],
};
