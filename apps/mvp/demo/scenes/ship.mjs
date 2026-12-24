// Scene 2: the way to the ship and the flight. MODE: 0 landed, 1 flight, 2 spool, 3 calibration, 4 travel.
export default {
  title: 'Путь к кораблю и полёт',
  s: 11, // about so many seconds, for the grouping
  look: ['apps/mvp/src/ship.mjs', 'apps/mvp/src/cockpit', 'apps/mvp/src/game/play.mjs', 'crates/cascade-core/src/mvp/flight.rs', 'crates/cascade-core/src/mvp/near.rs', 'crates/cascade-core/src/mvp/atc.rs'],
  tests: [
    {
      id: 'to-the-seat', name: 'По трапу в свой корабль и в кресло пилота, и обратно на ноги', start: 'city-pad-1',
      play(p) {
        p.aboard('по трапу к креслу пилота');
        p.use({in: 'ship', at: [0.02, 0.55, -5.4]}, /кресло пилота/);
        p.until('игрок сидит в кресле пилота', () => p.g.seated, 4);
        p.press('KeyY');
        p.until('Y поднимает из кресла', () => !p.g.seated && !p.g.anim, 4);
      },
    },
    {
      id: 'take-off', name: 'Взлёт с поворотом из любого ангара не бьёт корабль', start: 'belt-pad-1-seat',
      play(p) {
        for (const [id, turn, roll] of [['belt-pad-1-seat', {dx: 12}], ['belt-pad-1-seat', {dy: 8}], ['station-hangar-1-pad-seat', {dx: 20, dy: 8}], ['city-hangar-1-pad-seat', {}, 'KeyE']]) {
          p.start(id);
          const whole = p.hull();
          p.M.input({Space: true, ...(roll ? {[roll]: true} : {})});
          for (let i = 0; i < 40; i++) { p.M.input(turn); p.M.advance(0.05); }
          p.M.input({Space: false, ...(roll ? {[roll]: false} : {})}); p.wait(1.5);
          p.must(`корабль взлетел (${id})`, p.G.ship.mode === 1, `режим ${p.G.ship.mode}`);
          p.must(`корабль цел (${id})`, p.hull() >= whole, `худшая часть ${p.hull()} из ${whole}`);
        }
      },
    },
    {
      id: 'floor-goes-down', name: 'Пол ангара А1 увозит корабль с пилотом вниз, корабль цел, взлететь под землёй нельзя', start: 'city-storey',
      look: ['apps/mvp/src/hangars.mjs', 'apps/mvp/src/cockpit', 'crates/cascade-core/src/mvp/hangars.rs', 'crates/cascade-core/src/mvp/hangars', 'crates/cascade-core/data/mvp-hangars.json'],
      play(p) {
        p.start('city-hangar-1-pad-seat'); // the start above is only there where the floors move
        const whole = p.hull(), top = p.G.ship.pos.slice(), down = () => Math.hypot(...top.map((v, i) => v - p.G.ship.pos[i]));
        p.press('KeyT');
        p.until('пол опускает корабль на 40 метров', () => down() > 39, 60);
        p.must('пилот сидит в кресле', p.g.seated);
        p.hold('Space', 1.5);
        p.must('под землёй корабль не взлетает', p.G.ship.mode === 0, `режим ${p.G.ship.mode}`);
        p.must('корабль цел', p.hull() >= whole, `худшая часть ${p.hull()} из ${whole}`);
      },
    },
    {
      id: 'ship-terminal', name: 'Терминал кораблей меняет судно в личном ангаре: одно уезжает в хранилище, другое приезжает', start: 'city-own-terminal',
      look: ['apps/mvp/src/hangars.mjs', 'apps/mvp/src/hangars', 'apps/mvp/src/region/screens.mjs', 'crates/cascade-core/src/mvp/hangars', 'crates/cascade-core/data/mvp-hangars.json'],
      play(p) {
        const own = () => p.M.hangars.terminals.fresh(0), at = p.at();
        p.given('у пилота есть второе судно', own().ships.length > 1, own().ships.map((s) => s.name).join(', '));
        const k = own().ships.findIndex((s, i) => i !== own().active), was = own().active, {name} = own().ships[k];
        p.button('ships_home', name);
        p.button('ships_home', `«${name}» в личный ангар`);
        p.must('порт принял заказ', own().order?.ship === k, p.visor().join(' / '));
        p.until(`«${name}» стоит в личном ангаре`, () => own().ships[k].at === 'box' && !own().order, 140);
        p.must('прежнее судно лежит в хранилище', own().ships[was].at === 'stow', own().ships[was].where);
        p.must('игрок стоит, где стоял', Math.hypot(...p.at().map((v, i) => v - at[i])) < 0.05, p.at().map((v) => v.toFixed(1)).join(', '));
      },
    },
    {
      id: 'landing-help', name: 'Помощь посадки сама сажает корабль целым', start: 'station-d1-approach-150m',
      play(p) {
        const atc = p.W.st.atc, whole = p.hull();
        if (!['cleared', 'corridor'].includes(atc?.phase)) { p.press('KeyT'); p.wait(0.5); }
        p.press('KeyG');
        p.must('G включает помощь посадки', p.G.ship.assist, p.visor().join(' / '));
        p.until('корабль стоит на площадке', () => p.G.ship.mode === 0, 90);
        p.must('корабль цел', p.hull() >= whole, `худшая часть ${p.hull()}`);
      },
    },
    {
      id: 'quantum', name: 'Квантовый прыжок от города довозит до станции', start: 'city-approach', look: ['crates/cascade-core/src/mvp/quantum.rs', 'crates/cascade-core/src/mvp/flight.rs', 'apps/mvp/src/cockpit', 'apps/mvp/src/game/play.mjs'],
      play(p) {
        const goal = p.g.dests.find((d) => d.id === 'station')?.pos, far = () => Math.hypot(...goal.map((v, i) => v - p.G.ship.pos[i]));
        p.given('станция есть среди целей прыжка', !!goal, p.g.dests.map((d) => d.id).join(', '));
        const d0 = far();
        p.M.autopilot.quantum('station');
        p.until('привод готовится и прыжок начинается', () => p.G.ship.mode === 4, 60);
        p.until('прыжок кончается', () => p.G.ship.mode === 1, 90);
        p.must('корабль у станции', far() < 60_000 && far() < d0, `до станции ${Math.round(far() / 1000)} км`);
      },
    },
    {
      id: 'full-speed-at-ring', name: 'На полном ходу корабль сам не даёт врезаться в станцию', start: 'station-d1-approach-500m', look: ['crates/cascade-core/src/mvp/near.rs', 'crates/cascade-core/src/mvp/flight.rs'],
      play(p) {
        const whole = p.hull();
        for (const [yaw, pitch] of [[0, 0], [30, 8]]) {
          p.start('station-d1-approach-500m');
          p.M.input({dx: yaw * 12, dy: pitch * 12}); p.wait(0.8);
          p.hold(['KeyW', 'ShiftLeft'], 9);
          p.must('корабль цел', p.hull() >= whole, `худшая часть ${p.hull()}`);
        }
      },
    },
  ],
};
