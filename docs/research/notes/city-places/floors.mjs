// The floors of the giants: how far apart the streets stand, how many windows a shift lights, what is seen of it from three kilometres.
//   node floors.mjs             the limits Э1…Э6 of docs/design/city-update/floors.md
import {fileURLToPath} from 'node:url'; import {read, bench, n0, f1} from './place.mjs';
export const G = read('./floors.json', import.meta.url), step = G.floor * G.every, wall = read('./wall.json', import.meta.url);
const main = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1], {say, judge} = bench(main, 'check');
const sum = (a) => a.reduce((s, q) => s + q, 0);
// ---- each giant: its streets, its lamps, its shift
export const giants = G.giants.map((g) => {
  const long = sum(g.street.flat()), streets = Math.max(...g.street.map((s) => s.length)), lamps = Math.round(long / G.lamp), now = g.work / g.shifts;
  const rooms = now / G.at_wall, glass = rooms * G.room, belts = glass / (G.belt * G.lit * G.stretch), share = belts / (long / G.stretch);
  const stairs = Math.round(long / G.stair.every), landings = stairs * G.every, MWstairs = landings * G.stair.W / 1e6;   // a stair from street to street, a lamp on every landing
  return {...g, stairs, landings, MWstairs, high: g.top - g.foot, long, streets, lamps, now, rooms, glass, belts, share, MWlamps: lamps * G.lampW / 1e6};
});
export const share = sum(giants.map((g) => g.belts)) / (sum(giants.map((g) => g.long)) / G.stretch);
// ---- what a frame of 1920 points shows: metres to points at a distance
export const views = G.views.map((v) => ({...v, px: 1920 / (2 * v.at * Math.tan(v.angle * Math.PI / 360))}));
for (const g of giants) say(`${g.name}: ${n0(g.high)} м, улиц ${g.streets}, вместе ${n0(g.long / 1000)} км, фонарей ${n0(g.lamps)}, это ${f1(g.MWlamps)} МВт; в смене ${n0(g.now)} человек, у стены ${n0(g.rooms)} комнат, поясов ${n0(g.belts)} по ${f1(G.stretch)} м, ${f1(g.share * 100)} % длины`);
for (const v of views) say(`   ${v.name}, ${n0(v.at)} м: шаг улиц ${f1(step * v.px)} точек, этаж ${f1(G.floor * v.px)}, перила ${f1(1.15 * v.px)}, человек ${f1(1.8 * v.px)}, номер улицы ${f1(16.8 * v.px)}`);
say(`до лестницы не дальше ${f1(G.stair.every / 2)} м, это ${n0(G.stair.every / 2 / G.stair.walk)} с шагом; пролётов ${giants.map((g) => `${g.name} ${n0(g.stairs)}, ${f1(g.MWstairs)} МВт`).join('; ')}`);
const tier = wall.wall.tier, bad = [];
if (Math.abs(step / tier - Math.round(step / tier)) > 1e-6) bad.push(`в шаге улиц не целое число ярусов по ${tier} м`); if (step < 45 || step > 75) bad.push('улица 1 не попадает в пояс входа 45…75 м');
judge('Э1', !bad.length, bad.length ? bad.join('; ') : `этаж ${f1(G.floor)} м, улица через ${G.every} этажей, ${f1(step)} м; это же ${Math.round(step / tier)} ярусов жилой стены; улица 1 стоит в поясе входа 45…75 м, улица 7 на ${f1(step * 7)} м`);
judge('Э2', Math.abs(G.scene.belt / share - 1) <= .1, `светлых поясов по людям ${f1(share * 100)} % длины улиц, в сцене ${f1(G.scene.belt * 100)} %`);
const far = views[0]; judge('Э3', step * far.px >= 12 && 16.8 * views.at(-1).px >= 30, `с ${n0(far.at)} м шаг улиц ${f1(step * far.px)} точек; номер с ${n0(views.at(-1).at)} м ${n0(16.8 * views.at(-1).px)} точек`);
judge('Э4', G.scene.pane[0] <= 3 && G.scene.pane[1] <= 2.5, `самое большое светлое пятно вне гаваней ${G.scene.pane.map(f1).join(' × ')} м`);
judge('Э5', giants[0].MWlamps <= .02 * giants[0].MW, `фонари улиц «Раскола» ${f1(giants[0].MWlamps)} МВт из ${giants[0].MW}, ${f1(giants[0].MWlamps / giants[0].MW * 100)} %`);
const secs = (k) => sum(G.scene.frames[k]), slower = secs('with') / secs('without') - 1;
judge('Э6', G.scene.triangles <= .1 * G.scene.city && slower <= .1, `треугольников ${n0(G.scene.triangles / 1000)} тысяч, у города на экране ${n0(G.scene.city / 1e6)} млн, это ${f1(G.scene.triangles / G.scene.city * 100)} % (без копий ${f1(G.scene.own / 1e6)} млн, ${n0(G.scene.triangles / G.scene.own * 100)} %); два кадра считаются ${secs('with')} с, без полов ${secs('without')}`);
