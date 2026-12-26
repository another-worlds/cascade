// One sits and lies outside the district too: on the benches and chairs of the
// port, the stations, the ring's night city and the moon town, in their free
// capsules, in a wagon by the window while the train goes. The places are the
// showcase's models; tools/gen-furniture.mjs finds the single seats in the models'
// lists and proves them on the built page (seats.json). How one goes down and
// gets up is rest.mjs, the same as for the district's own chairs.
import {D2R} from '../game/math.mjs';
import SEATS from './seats.json';
import CAR from '../../models/tram.json';

/** How far a seat may be to be offered at all, metres in the plan. */
const NEAR = 3.2;
const LINES = {sit: ['E — сесть', ''], bed: ['E — лечь', ''], capsule: ['Капсула свободна', 'E — лечь']};

export function createSeats(R) {
  const {g} = R, places = {};
  for (const [place, list] of Object.entries(SEATS)) {
    if (!g.frames[place]) continue;
    places[place] = list.map(([kind, x, y, z, yaw, ex, ez], i) => {
      const spot = {id: `${place}_${kind}_${i + 1}`, pos: [x, y, z], yaw, exit: [ex, floorOf(g.frames[place], ex, y, ez), ez]};
      if (kind === 'sit') return {place, kind, spot, lines: () => LINES.sit};
      // In a capsule the head lies turned to its open side. The flat's bed stands free: there one looks up.
      const a = yaw * D2R + Math.PI, side = (ex - x) * -Math.cos(a) + (ez - z) * Math.sin(a) > 0 ? 1 : -1, home = place === 'city' && y > 100;
      if (!home) spot.gaze = {lift: 0.10, yaw: 46 * side, pitch: 6};
      return {place, kind, spot, lines: () => (home ? LINES.bed : LINES.capsule)};
    });
  }
  function floorOf(f, x, y, z) {
    const ys = (f.colliders(x - 0.2, z - 0.2, x + 0.2, z + 0.2) ?? []).filter((c) => c.type === 'floor' && c.y < y).map((c) => c.y);
    return ys.length ? Math.max(...ys) : y - 0.48;
  }

  // ---- a wagon: the benches under the windows, both sides (models/make_tram.py), without who rides
  const ride = [];
  for (const s of [1, -1]) for (const [a, b] of CAR.benches) {
    const n = Math.max(2, Math.round((b - a) / 0.54));
    for (let i = 0; i < n; i++) {
      const z = a + (b - a) * (i + 0.5) / n, x = s * (CAR.in - CAR.bench_d / 2 - 0.02);
      const free = CAR.people.map((list) => !list.some(([px, pz, , pose]) => pose === 'sit' && px * s > 0 && Math.abs(pz - z) < 0.44));
      ride.push({free, x, z, s, spot: {id: `tram_${s > 0 ? 'r' : 'l'}_${ride.length + 1}`, pos: [x, CAR.bench_h, z], yaw: s * 90, exit: [s * 0.55, 0, z]}});
    }
  }
  const wagon = () => R.game.tram?.st.no ?? 0;

  const out = [];
  R.rest.from(() => {
    const f = g.frame, p = g.body.pos;
    out.length = 0;
    if (f.id === 'tram') { for (const q of ride) if (q.free[wagon()] && Math.hypot(q.x - p[0], q.z - p[2]) < NEAR) out.push({place: f, kind: 'sit', spot: q.spot, lines: () => LINES.sit}); return out; }
    for (const q of places[f.id] ?? []) if (Math.abs(q.spot.exit[1] - p[1]) < 1.5 && Math.hypot(q.spot.pos[0] - p[0], q.spot.pos[2] - p[2]) < NEAR) out.push(q);
    return out;
  });

  // ---- starts for the debugger: already in the seat
  /** The free seat nearest to a point of a place. */
  const nearest = (place, x, y, z, kind = 'sit') => (places[place] ?? []).filter((q) => q.kind === kind && Math.abs(q.spot.pos[1] - y) < 1.5).sort((a, b) => Math.hypot(a.spot.pos[0] - x, a.spot.pos[2] - z) - Math.hypot(b.spot.pos[0] - x, b.spot.pos[2] - z))[0] ?? null;
  const start = (id, label, group, pad, place, at, kind = 'sit') => {
    const q = nearest(place, ...at, kind);
    if (!q) return null;
    const {pos, exit} = q.spot;
    return {id, label, group, pad, at: () => ({place, x: exit[0], z: exit[2], look: [pos[0], pos[1] + 0.2, pos[2]], hint: exit[1]}), after: () => (kind === 'lie' ? R.rest.wakeIn(place, q.spot) : R.rest.sitIn(place, q.spot))};
  };
  /** In a wagon of the station's line that left the cargo district `after` seconds ago, by the window. */
  const byWindow = (id, label, after) => {
    let q = null;
    return {
      id, label, group: 'station', pad: ['station', 'station_pad_1'],
      at: () => {
        const line = R.game.tram?.of('station'); // made after the district: looked for when it is asked
        if (!line) return null;
        const T = line.line, off = (i) => Math.abs(T.eta(g.S.t, i, 1) - (T.leg(1) - after));
        const k = [...Array(T.trains ?? 6).keys()].reduce((b, i) => (off(i) < off(b) ? i : b), 0);
        line.board(k, 0, [0, 0, 0.8]);
        q = ride.find((s) => s.free[0] && s.s === 1 && Math.abs(s.z) < 1.9);
        g.seated = false; g.anim = null; g.body.pos = q.spot.exit.slice(); g.body.vel = [0, 0, 0]; g.body.grounded = true; g.body.yaw = -Math.PI / 2; g.body.pitch = -0.1;
        return {done: {frame: 'tram', pos: g.body.pos.slice(), seated: false}};
      },
      after: () => R.rest.sitIn(g.frame, q.spot),
    };
  };
  const jumps = [
    start('sit_port', 'Сесть: терминал порта, у окна на причал', 'city', null, 'city', [-60, 20.5, -20]),
    start('sit_noodle', 'Сесть: лапшичная в кольце, табурет у стойки', 'station', ['station', 'station_pad_1'], 'station', [2.8, -369.3, -1584]),
    byWindow('sit_train', 'Сесть: «Виток», у окна, поезд идёт к кольцу', 9),
    start('sit_view', 'Сесть: скамья на смотровой «Подъём»', 'station', ['station', 'station_pad_1'], 'station', [6.5, -369.5, -1600.3]),
    start('sit_shaft', 'Сесть: скамья на галерее ствола', 'moon', ['settlement', 'settlement_pad_1'], 'settlement', [-13, 0.5, 356]),
    start('lie_capsule', 'Лечь: капсула в каютах смены', 'moon', ['settlement', 'settlement_pad_1'], 'settlement', [-35.3, 0.5, 362], 'lie'),
  ].filter(Boolean);

  return {
    places, ride, nearest, jumps,
    /** The seats of the wagon one is in (for the bots). */
    inWagon: () => (g.frame.id === 'tram' ? ride.filter((q) => q.free[wagon()]) : []),
  };
}
