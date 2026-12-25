// The chasm of the lower town, deeper (Alex, 26.12, 00:27: «сделай раза в 2 или в 3 пропасть… Глубже», «более интересные, на дне, объекты»). One place for the numbers:
// the 3D scene, the sheets, the page and chasmcheck.mjs read them. Metres; z up from the lip, x across, y along the ring's axis. `node chasm.mjs OUT.json` writes it for Blender.
import {sections, VOLUME} from './nets.mjs';
export const HULL = {deep: 3500, roof: 300, high: 1434, eye: 1044};          // the hull under the deck; the roof of the lower town; from the lip to its ceiling; the wagon over the lip, as in the accepted frame
export const LIP = {x: [-46, 346], under: HULL.roof + HULL.high};          // how far the lip is under the deck
export const FLOOR = -1350, BELLY = HULL.deep - LIP.under + FLOOR;          // what is left under the floor for the plates that throw heat out, their pumps, the shield of water
export const DEPTH = {was: HULL.eye, now: HULL.eye - FLOOR, times: (HULL.eye - FLOOR) / HULL.eye};
// every level: how far its shelf stands into the gap on the left and the right bank, how far the wall under it falls back, its work
export const LEVELS = [
  {id: 'lip', z: 0, name: 'Кромка', out: [0, 0], back: [0, 0], what: 'дома, лифты, перила: отсюда спускаются', who: 'лифтовой', light: [1, .74, .5]},
  {id: 'market', z: -170, name: 'Рынок', out: [34, 30], back: [34, 34], what: 'ряды в три прохода, кухни, склады лавок', who: 'весовщица ряда', light: [1, .7, .42]},
  {id: 'garden', z: -400, name: 'Сады воды', out: [26, 40], back: [20, 26], what: 'пруды с камышом чистят воду домов, над ними грядки', who: 'садовник пруда', light: [.86, 1, .8]},
  {id: 'yard', z: -640, name: 'Лётный двор', out: [12, 12], back: [30, 26], what: 'гаражи и мастерские летунов: заехал боком, починили, вылетел', who: 'механик летунов', light: [.84, .93, 1]},
  {id: 'throat', z: -880, name: 'Горло', out: [62, 62], back: [10, 10], what: 'решётки забирают тёплый воздух, водяные колёса крутят винты', who: 'смотритель решёток', light: [1, .5, .26]},
  {id: 'old', z: -1110, name: 'Старый город', out: [30, 34], back: [88, 88], what: 'дома-капсулы первых жителей, стоят друг на друге', who: 'старожилы', light: [1, .78, .5]},
  {id: 'lake', z: FLOOR, name: 'Озеро', out: [40, 40], back: [88, 88], what: 'набережная, Первый, винты, холодная вода', who: 'лодочница', light: [.62, .95, 1]}];
export const WALLS = [-600, 3330];          // the shields that close the chasm at both ends; the gates in them stand open
const S = sections().slice(2, 2 + Math.round((WALLS[1] - WALLS[0]) / 1000 / VOLUME.km)), sum = (k) => S.reduce((a, q) => a + q[k], 0);          // two sections of the lower town, 2 km each, share one chasm
export const TOWN = {sections: S.length, people: sum('people'), mw: sum('mw'), drink: sum('drink')};
export const FANS = {n: 4, d: 110, v: 2, at: [[84, 1240], [216, 1240], [84, 2420], [216, 2420]], pa: 80, eff: .65};          // two pairs, one at each end of the ship; m/s of the air through them; the pull they need [guess]
export const LAKE = {x: [-64, 364], y: [900, 2760], deep: 6};
export const SHIP = {name: 'Первый', long: 620, wide: 92, high: 74, x: 150, y: 1830, room: .5, each: 16};          // lies on its cradle along the chasm; the share of the inside that is free, m3 for one in the shelter
export const WATER = {steps: LEVELS.length - 1, eff: .85};
export const heat = (() => {
  const area = Math.PI * FANS.d ** 2 / 4 * FANS.n, flow = area * FANS.v, air = TOWN.mw / 2, dT = air * 1e6 / (flow * 1.2 * 1005);          // half of the heat goes with the air, half with the water of the machines
  const pull = flow * FANS.pa / FANS.eff / 1e6, drop = TOWN.drink * 1000 / 86400, wheels = drop * 9.81 * -FLOOR * WATER.eff / 1e6;
  const lake = (LAKE.x[1] - LAKE.x[0]) * (LAKE.y[1] - LAKE.y[0]) * LAKE.deep - SHIP.long * SHIP.wide * LAKE.deep, warm = TOWN.mw * 1e6 * 86400 / (lake * 1000 * 4186);
  return {area, flow, air, dT, pull, drop, wheels, lake, warm};
})();
export const shelter = Math.round(SHIP.long * SHIP.wide * SHIP.high * .72 * SHIP.room / SHIP.each / 1000) * 1000;          // .72: the hull is round
export const BRIDGES = [{y: 420, z: -60, w: 26, kind: 'tram'}, {y: 980, z: -170, w: 40, kind: 'market'}, {y: 1480, z: -60, w: 20, kind: 'foot'}, {y: 2330, z: -170, w: 40, kind: 'market'}, {y: 2900, z: -400, w: 34, kind: 'garden'}, {y: 640, z: -400, w: 34, kind: 'garden'}, {y: 1330, z: -640, w: 22, kind: 'crane'}, {y: 2520, z: -640, w: 22, kind: 'crane'}, {y: 3120, z: -60, w: 26, kind: 'tram'}, {y: 1010, z: -1110, w: 9, kind: 'rope'}, {y: 2680, z: -1110, w: 9, kind: 'rope'}];
export const LIFTS = [[-1, 1560], [-1, 2620], [-1, 700], [1, 1070], [1, 2100], [1, 3000]];          // side, y: glass tubes from the lip to the lake
export const CASCADE = [[1, 1530], [-1, 2180]];          // side, y: where the water of the houses goes down its steps
export const RIBS = {first: -420, step: 310, each: 13, stairs: 2, wide: 1.6, square: 3};          // the thick ribs of both banks, thirteen on each; two flights of stairs inside every one, from the lip to the quay. The first three lead to the rooms under the near square: from there the ship is two kilometres away
export const alarm = (() => {          // the shelter fills from the old town, one level up: people a second for a metre of stairs and of gangway, m/s down the stairs and along the quay [guess]
  const on = {stairs: 1, flat: 1.2, down: .35, walk: 1.2, cabin: 12, every: 20}, wide = 8.4, ways = 7, seven = ways * wide * on.flat * .8, ribs = (RIBS.each - RIBS.square) * 2 * RIBS.stairs * RIBS.wide * on.stairs, lifts = LIFTS.length * on.cabin / on.every;
  const down = (LEVELS[5].z - LEVELS[6].z) / on.down, ys = [...Array(RIBS.each)].map((_, i) => RIBS.first + i * RIBS.step).slice(RIBS.square), far = Math.max(...ys.map((y) => Math.min(Math.abs(y - 1680), Math.abs(y - 2035))));
  return {on, ribs, seven, lifts, down, far, stairs: (shelter / Math.min(ribs, seven) + down + far / on.walk) / 60, byLift: shelter / lifts / 3600};
})();
export const DUCT = {r: 15.2, way: [[30, 150, -924], [14, 142, -1030], [-10, 118, -1180], [8, 86, -1300], [null, 52, -1343]], end: 34};          // from the throat to the rim of a fan, two on each side of it: metres out of the wall, metres along from the fan, z; the last point is `end` from its axis
export const COLUMNS = [{name: 'К8', x: 268, y: 1708, w: 65, d: 96}, {name: 'опора 5', x: 284, y: 1848, w: 87, d: 83}];          // two houses of the accepted frame stood in the gap: they now rise from the lake; the size is at the water
export const GANG = {left: [1680, 1782, 1884, 2035], right: [1780, 1920, 2035], wide: 8.4};          // y of the gangways from the quays to the First; the right bank goes round the two columns
export const LIFT = {v: 10, a: 1, stop: 25, r: 5.2, out: 72};          // m/s, m/s2, s at a level, radius of the tube, metres out of the wall [guess]
// how four people get where they work or rest: legs of [what, metres, m/s] or [what, seconds]; places are the ones above, so a moved lift or gangway changes the time
export const WAYS = (() => {
  const ride = (m) => m / LIFT.v + LIFT.v / LIFT.a + LIFT.stop, walk = (s, m) => [s, m, 1.2], bank = Math.abs(SHIP.x - 66 - (LIP.x[0] + 40)), hull = 82, L1 = LIFTS[0][1], G = GANG.left, off = 20;
  const list = [
    {who: 'семья с кромки', why: 'поесть на улице «Первого»', legs: [['лифт с кромки до воды', ride(-FLOOR)], walk('по набережной до сходен 1', Math.abs(G[0] - L1) + off), walk('по сходням', bank), ['подъёмник на спину корабля', hull / 3 + 15]]},
    {who: 'лодочница', why: 'перевозит с берега на берег вокруг носа', legs: [['посадка 22 человек', 60], ['лодкой вокруг носа', LIP.x[1] - LIP.x[0] - 80 + 2 * (G[0] - (SHIP.y - SHIP.long / 2 - 30)), 2.5], ['высадка', 40]]},
    {who: 'смотритель винта', why: 'раз в вахту проходит к оси и слушает подшипник', legs: [walk('с набережной до обода', 30), walk('по мостику над лопастями до оси', FANS.d / 2)]},
    {who: 'жилец старого города', why: 'по тревоге в убежище', legs: [['лестницей в ребре вниз', LEVELS[5].z - LEVELS[6].z, alarm.on.down], walk('по набережной, самый далёкий', alarm.far), walk('по сходням', bank)]}];
  return list.map((w) => ({...w, min: w.legs.reduce((a, l) => a + (l.length > 2 ? l[1] / l[2] : l[1]), 0) / 60}));
})();
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('chasm.mjs')) {
  const o = {HULL, LIP, FLOOR, BELLY, WALLS, DEPTH, LEVELS, TOWN, FANS, LAKE, SHIP, WATER, heat, shelter, BRIDGES, LIFTS, CASCADE, COLUMNS, GANG, LIFT, DUCT, RIBS, alarm, WAYS, all: VOLUME.inside};
  if (process.argv[2]) (await import('node:fs')).writeFileSync(process.argv[2], JSON.stringify(o));
  else console.log(JSON.stringify({BELLY, DEPTH, TOWN, heat, shelter, WAYS: WAYS.map((w) => `${w.who}: ${w.min.toFixed(1)} мин`)}, null, 1));
}
