// Scene 3: the stations «Якорь» and «Ворота» as they stand now: the main station with its ring, the belt, the town on the moon.
const screens = (p, place) => p.M.places[place].terminals.map((t) => { const l = p.M.work.terminals.byId[t.id], c = l?.center ?? t.pos, n = l?.n ?? t.facing ?? [0, 0, 1], d = l ? 1.25 : 1.6; return [`к экрану «${t.name}»`, [c[0] + n[0] * d, c[2] + n[2] * d]]; });
const shops = (p, place, ring) => (p.R?.data.shops?.shops ?? []).filter((s) => s.place === place && /^ring/.test(s.id) === ring).map((s) => [`к магазину ${s.id}`, s.stand.at]);
export default {
  title: 'Станции',
  s: 13, // about so many seconds, for the grouping
  look: ['apps/mvp/src/places.mjs', 'apps/mvp/src/ringcity.mjs', 'apps/mvp/src/dock.mjs', 'apps/mvp/src/belt.mjs', 'apps/mvp/src/outpost.mjs', 'apps/mvp/models', 'crates/cascade-core/data/mvp-places.json'],
  tests: [
    {
      id: 'station-ways', name: 'На станции есть дорога ко всем экранам, магазинам, поезду и своему доку', start: 'station-hall',
      play(p) { for (const [name, at] of [...screens(p, 'station'), ...shops(p, 'station', false), ['к поезду', [13.3, -107.6]], ['к доку Д1', [1.6, -41.2]]]) p.open(name, at); },
    },
    {
      id: 'dock-to-hall', name: 'От корабля у Д1 через шлюз можно войти в зал станции', start: 'station-d1-deck', look: ['apps/mvp/src/dock.mjs', 'apps/mvp/src/region/locks.mjs', 'crates/cascade-core/data/mvp-places.json', 'apps/mvp/models'],
      play(p) { p.goTo([1.6, -41.2], {max: 90}); },
    },
    {
      id: 'train-to-ring', name: 'Поезд увозит со станции в кольцо и выпускает на площадь', start: 'station-to-train', look: ['apps/mvp/src/tram.mjs', 'apps/mvp/src/line.mjs', 'apps/mvp/src/ring.mjs', 'apps/mvp/src/ring-track.mjs', 'apps/mvp/src/ringcity.mjs'],
      play(p) {
        const T = p.M.tram.of('station'), Q = T.line.stops, at = (i, x, z) => { const q = Q[i], c = Math.round(Math.cos(q.yaw ?? 0)), s = Math.round(Math.sin(q.yaw ?? 0)); return [q.origin[0] + x * c + z * s, q.origin[2] - x * s + z * c]; };
        // Straight to a point by the keys: into the doors and out of them no plan is needed.
        const go = (x, z, s) => { const f = p.g.frame.id; for (let t = 0; t < s && p.g.frame.id === f && p.far(x, z) > 0.25; t += 0.1) { p.g.body.yaw = Math.atan2(-(x - p.at()[0]), -(z - p.at()[2])); p.g.body.pitch = 0; p.hold('KeyW', 0.1); } };
        p.goTo(at(0, 4.3, 1.6), {max: 60});
        const here = () => T.st.trains.findIndex((k) => k.stop === 0);
        p.until('поезд приходит и открывает двери', () => here() >= 0 && T.st.trains[here()].doors > 0.95, 120);
        go(...at(0, 4.3, -1.9), 6);
        p.must('игрок вошёл в вагон', p.g.frame.id === 'tram', `он в «${p.g.frame.id}» у ${p.at().map((v) => v.toFixed(1))}`);
        const mine = () => T.st.trains[T.st.train];
        p.until('поезд доезжает до кольца', () => mine().stop === 1 && mine().doors > 0.95, 240);
        const side = Q[1].side, z = p.at()[2] < 0 ? -4 : 4;
        go(side * 0.6, z, 5); go(side * 3.4, z, 5);
        p.must('игрок вышел на платформу кольца', p.g.frame.id === 'station', `он в «${p.g.frame.id}»`);
        p.goTo([4.4, -1569.6], {max: 60});
      },
    },
    {
      id: 'ring-ways', name: 'С платформы кольца есть дорога к его лавкам и бару', start: 'ring-platform', look: ['apps/mvp/src/ringcity.mjs', 'apps/mvp/src/ring.mjs', 'apps/mvp/models'],
      play(p) { for (const [name, at] of [...shops(p, 'station', true), ['на площадь', [4.4, -1569.6]]]) p.open(name, at); },
    },
    {
      id: 'moon-ways', name: 'В «Куполе» на Луне и на Поясной есть дорога ко всем экранам', start: 'settlement-hab',
      play(p) { for (const [name, at] of screens(p, 'settlement')) p.open(name, at); p.start('belt-station-hab'); for (const [name, at] of screens(p, 'belt_station')) p.open(name, at); },
    },
  ],
};
