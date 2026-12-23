// The plan stands in the city: createCityShow() joins the counted hour
// (flow.mjs, market.mjs, stalls.mjs) with the things that show it.
import * as THREE from 'three';
import plan from './city.json';
import {createCity} from './flow.mjs';
import {days, districts, priceAt, GOODS, SHOCK} from './market.mjs';
import {stalls, most, STEPS} from './stalls.mjs';
import {buildDecks, buildPiers, buildMouths, buildCars, uCity} from './streets.mjs';
import {buildThings} from './things.mjs';
import {buildGround, zonePicture, tintMasses, uZone, USE} from './ground.mjs';
import {createGeneral} from './general.mjs';
import {buildFolk} from './folk.mjs';

export {GOODS, USE, STEPS, SHOCK};
/** The junctions a person sees from the ground. */
const HEROES = [[200, -400], [200, 400]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createCityShow({place, weak = false}) {
  const city = createCity(plan), root = new THREE.Group(); root.name = 'city:plan';
  const arms = plan.rift, rift = (x, z) => { let d = 1e9; for (const [half, P] of arms) for (let i = 0; i + 1 < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], L2 = (bx - ax) ** 2 + (bz - az) ** 2, t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2, 0, 1); d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)) - half); } return d; };
  const zones = zonePicture(plan), ground = buildGround(plan, zones), decks = buildDecks(city), cars = buildCars(city), things = buildThings(city, weak);
  const line = place.decor.find((d) => d.kind === 'line'), stops = (line?.stops ?? []).map((s) => ({x: s.at[0], z: s.at[1], name: s.name})); stops.line = line?.points.map((p) => [p[0], p[2]]);
  const sheet = createGeneral(city, {stops, weak});
  root.add(ground, decks, buildPiers(city, rift), buildMouths(city), ...cars.meshes, things.root, sheet.mesh);
  const bridges = city.links.filter((l) => l.bridge && !l.spur);

  const now = {hour: 7, shifts: 'together', cargo: 1, years: 6, event: null, closed: false, day: SHOCK, layer: 'none', good: 'water'};
  let h = null, m = null, D = null, st = null, busiest = null, folk = null;
  /** Everything that follows from the state, from the trips to the stalls. */
  function count() {
    if (now.closed && !busiest) { const free = city.hour(now); busiest = [...bridges].sort((a, b) => free.links[b.i].reduce((s, r) => s + r.n, 0) - free.links[a.i].reduce((s, r) => s + r.n, 0))[0].i; }
    h = city.hour({hour: now.hour, shifts: now.shifts, cargo: now.cargo, closed: now.closed ? [busiest] : null});
    m = days(city, {cargo: now.cargo, event: now.event}); D = districts(city, h); st = stalls(city, h, now.years);
    // The way to the port from every node, for the boards.
    const w = new Map(); { const cost = (l) => (h.links[l.i][0].time + h.links[l.i][1].time) / 2, heap = city.port.gates.map((k) => [0, k]), adj = city.adj; while (heap.length) { let b = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[b][0]) b = i; const [d, k] = heap.splice(b, 1)[0]; if (w.has(k)) continue; w.set(k, d); for (const [q, l] of adj[k]) if (!w.has(q)) heap.push([d + cost(l), q]); } }
    decks.userData.hour(h); cars.hour(h); things.hour(h, {closed: now.closed, toPort: (k) => (w.get(k) ?? 0) / 60}); things.people(st); folk ??= buildFolk(city, root, HEROES, st); folk.trade(now.years >= 3); paint();
    return facts();
  }
  const price = (d) => priceAt(m[now.good], now.day, d.min);
  function paint() { sheet.draw(h, {layer: now.layer === 'flow' ? 'flow' : 'zones', districts: D, price: now.layer === 'price' ? (d) => `${GOODS[now.good].name}: ${price(d).toFixed(2).replace('.', ',')} за кг` : null}); }
  function facts() {
    const s = h.sum, dear = D.filter((d) => d.people > 5000).map((d) => [d, price(d)]).sort((a, b) => b[1] - a[1]), F = Object.entries(s.grades).reduce((a, [k, v]) => a + ('EF'.includes(k) ? v : 0), 0);
    return {people: city.people, jobs: city.jobs, cars: s.cars, stay: s.stay, onRoad: s.onRoad, half: s.half, p90: s.p90, lights: h.lights.size, bad: F, market: m, day: now.day, dear, cheap: dear[dear.length - 1], stalls: st.reduce((a, q) => a + q.n, 0), most: most(city), junctions: st.length, streets: city.links.reduce((a, l) => a + l.L, 0) / 1000, bridges: bridges.length};
  }
  // ---------- what a person looks at ----------
  const V = new THREE.Vector3();
  /** The rule of the thing in sight, in the words of the plan; `eye`: in the city's metres. */
  function seen(eye, way) {
    // The deck under the look: down to 220 m of sight.
    for (let s = 4; s < 420; s += s < 60 ? 2 : 6) {
      V.copy(way).multiplyScalar(s).add(eye);
      for (const j of city.junctions) if (j.links.length > 2 && Math.abs(j.x - V.x) < j.r && Math.abs(j.z - V.z) < j.r && Math.abs(V.y - j.y) < 1.6) { const l = h.lights.get(j.k); return l ? {say: `Перекрёсток со светофором, уровень ${l.grade}`, rule: `${Math.round(l.n).toLocaleString('ru')} машин в час, ждут в среднем ${Math.round(l.wait)} с`, from: 'потоки по главной и второй улице выше порога ГОСТ Р 52289: 750 и 75 в час'} : {say: 'Перекрёсток без светофора', rule: 'Поток ниже порога: светофор здесь не нужен', from: 'ГОСТ Р 52289, условие 1'}; }
      for (const l of city.links) { const a = l.pts[0], b = l.pts[l.pts.length - 1]; if (V.x < Math.min(a[0], b[0]) - 110 || V.x > Math.max(a[0], b[0]) + 110 || V.z < Math.min(a[2], b[2]) - 110 || V.z > Math.max(a[2], b[2]) + 110) continue; for (let i = 0; i + 1 < l.pts.length; i++) { const p = l.pts[i], q = l.pts[i + 1], L2 = (q[0] - p[0]) ** 2 + (q[2] - p[2]) ** 2, t = clamp(((V.x - p[0]) * (q[0] - p[0]) + (V.z - p[2]) * (q[2] - p[2])) / L2, 0, 1); if (Math.hypot(V.x - p[0] - t * (q[0] - p[0]), V.z - p[2] - t * (q[2] - p[2])) < l.half + 2.4 && Math.abs(V.y - p[1] - t * (q[1] - p[1])) < 1.6) { const r = h.links[l.i], n = r[0].n + r[1].n; return {say: `Улица ${l.i + 1}: ${['магистраль', 'районная', 'местная', 'подъезд к корпусу'][l.cls]}${l.bridge ? ', мост' : ''}, ${l.lanes}+${l.lanes} полосы`, rule: `${Math.round(n).toLocaleString('ru')} машин в час, загрузка ${Math.round(Math.max(r[0].use, r[1].use) * 100)} %${r[0].away + r[1].away > 60 ? `, ещё ${Math.round(r[0].away + r[1].away)} не поместились` : ''}`, from: `полос столько, сколько просит поток пересменки: ${Math.round(l.f).toLocaleString('ru')} в час`}; } } }
    }
    return null;
  }
  return {
    root, city, now, sheet, things, count, facts, seen, tint: (town) => tintMasses(town, plan, place.decor.find((d) => d.kind === 'masses').list),
    set(o) { const heavy = ['hour', 'shifts', 'cargo', 'closed'].some((k) => k in o && o[k] !== now[k]) || 'event' in o; Object.assign(now, o); if (heavy) return count(); if ('years' in o) { st = stalls(city, h, now.years); things.people(st); folk.trade(now.years >= 3); } paint(); return facts(); },
    get stalls() { return st; }, get hour() { return h; }, get market() { return m; }, get districts() { return D; },
    size: cars.size,
    /** `eye`: in the city's metres; `t`: the clock, s. */
    update(dt, t, eye, still) {
      uCity.uCityT.value = t % (90 * 720);
      const zone = now.layer === 'zones' ? 1 : 0, flow = now.layer === 'flow' ? 1 : 0, k = still ? 1 : 1 - Math.exp(-dt * 5); uZone.value += (zone - uZone.value) * k; uCity.uFlow.value += (flow - uCity.uFlow.value) * k;
      const y = eye[1] - city.ground(eye[0], eye[2]); cars.near(eye[0], eye[2], y < 500 ? 620 : 0); things.update(...eye); folk.update(t, eye);
    },
  };
}
