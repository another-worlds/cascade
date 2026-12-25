// The mine «Рудный-7» as a territory: what the world takes from it, who sees whom over the crater's
// wall and who is late. Counts, checks and draws sheet 3. node docs/world/metal/place.mjs
import fs from 'node:fs';
import { read, plain } from '../model.mjs';
import { C, Sheet, len, n } from '../kit.mjs';
const url = p => new URL(p, import.meta.url), json = p => JSON.parse(fs.readFileSync(url(p), 'utf8'));
const base = json('../../../crates/cascade-core/data/mvp-places.json').outpost, more = json('../../../crates/cascade-core/data/mvp-region-places.json').outpost, w = plain(read()), run = json('../run.json'), region = json('../../../crates/cascade-core/data/mvp-region.json'), folk = w.places.find(p => p.id === 'rudny').people;
const S = Object.fromEntries([...base.solids, ...more.solids].map(s => [s.id, s])), rim = more.flatten.rim, V = 1.2, R = 300e3;
const N = {}, trip = (a, b, ship) => run.trips.filter(t => t.a === a && t.b === b && t.ship === ship).reduce((s, t) => s + t.per_day, 0), flow = (a, g) => run.flow.filter(f => f.a === a && f.good === g).reduce((s, f) => s + f.t_day, 0);
N.fe = flow('rudny', 'ore_fe'); N.ti = flow('rudny', 'ore_ti'); N.oboz = trip('rudny', 'gorn', 'oboz'); N.ox = run.trips.filter(t => t.a === 'rudny' && t.ship === 'truck').reduce((s, t) => s + t.per_day, 0);
N.dock = (N.ox * (0.5 + 1.5) + N.oboz * (2 + 3)) / 1440 / 2; // loading by 5 s a crate, driving in and out: a guess
const mast = S.outpost_mast.max[1], frame = S.outpost_s43.max[1], crest = rim.crest, wall = rim.height, blind = h => h * crest / (h - wall); // where the sight line over the crest meets the ground
N.blind_mast = blind(mast) - crest; N.blind_frame = blind(frame) - crest; N.horizon = Math.sqrt(2 * R * frame) / 1000;
const jackal = region.vehicles.buggy, lynx = region.vehicles.apc; N.hidden = blind(mast) / jackal.off; N.open = Math.min(N.horizon, 3) * 1000 / jackal.off; // from behind the wall; from three kilometres off, where hills hide the rest: a guess
N.cordon_m = 5.6e3; N.cordon = 120 + N.cordon_m / lynx.road; N.loot = 90 + 180; // the fight and three minutes of loading: network-economy.md
const P = {
  digger: ['Забойщик', 'у выхода жилы', '#b4561f', [[76.5, 75], [73, 57], [66, 38], [41, 38], [6, 38], [0.6, 20], [0, -8]], 'домой, до двери модуля: через двор, мимо доков'],
  loader: ['Грузчик', 'стойки 1 и 2', '#2f7fb8', [[56, 66], [48, 52], [45, 38.5], [22, 38.5], [3, 38], [-3, 16], [-0.6, -8]], 'от стойки дока; ставит ящик за пять секунд'],
  hoist: ['Машинист подъёма', '', '#7a4f9a', [[21, -42], [15, -38], [15, -27], [12, -9], [1, -6], [0.4, -8]], 'от копра; уходит последним: в клети могут быть люди', 3],
  fitter: ['Слесарь дробилки', '', '#4b8b3b', [[-17, 20], [-12, 10], [-4, 2], [-0.8, -8]], 'под бункерами: ближе всех к двери'],
  guard: ['Дежурный', 'сейчас у ворот', '#5b6b7a', [[0, 34], [0, 10], [-7, 0], [-17.4, -2]], 'к мачте: сирена и огни там; что у самого вала, оттуда не видно'],
};
const late = Object.values(P).map(p => [p[0], len(p[3]) / V]);
const need = Math.ceil(7 * 3 * 7 / 5) + 1;
const checks = [
  [N.dock < 0.8, `доки заняты на ${Math.round(N.dock * 100)} %`], [N.hidden > Math.max(...late.map(x => x[1])), `кто спрятался за валом, во дворе через ${Math.round(N.hidden)} с, самому дальнему идти ${Math.round(Math.max(...late.map(x => x[1])))} с`],
  [N.open > Math.max(...late.map(x => x[1])), `кто едет открыто, виден за ${Math.round(N.open)} с, если кто-то смотрит`], [N.cordon < N.loot, `«Кордон» приезжает через ${Math.round(N.cordon)} с, налёт длится ${N.loot} с`], [folk >= need, `людей ${folk}, на три смены с выходными нужно ${need}`],
];
console.log(Object.entries(N).map(([k, v]) => `${k} ${(+v).toFixed(2)}`).join(', ')); for (const [ok, s] of checks) console.log((ok ? 'да  ' : 'НЕТ ') + s);
const M = [
  ['1', 88, 29, 'Щит у въезда: доки 1–2 прямо, ворота правее', 'водитель, сворачивая с Рудной дороги', 120, '60 см'],
  ['2', 59.5, 71, 'Номер дока и огонь: горит тот, куда заезжать', 'водитель «Обоза»: назад ему не сдать', 60, '95 см'],
  ['3', 65, 55, 'След захвата, косая штриховка вдоль дока', 'грузчик: ящик идёт над головой', 10, '–'],
  ['4', 47.5, 44, 'Переход от доков к воротам двора', 'водитель сбрасывает ход у угла', 30, '–'],
  ['5', 8, -48, 'Черта копра: ближе 6 м не стоять', 'все: сверху срывается руда', 25, '–'],
  ['6', 17, -34, 'Огонь клети: люди внизу', 'машинист и слесарь: подъём не обесточивать', 80, '–'],
  ['7', -22.5, 20, 'Под бункером висит руда', 'слесарь: сперва закрыть заслонку, потом лезть', 6, '10 см'],
  ['8', 4, 36, 'Стрелки к двери модуля, светятся сами', 'любой, кто бежит без света', 40, '40 см'],
  ['9', 1.8, -5, 'Счётчик у двери: сколько вошло', 'дежурный: запирать или ждать', 8, '15 см'],
  ['10', -18, -2, 'Мачта: сирена и огни тревоги', 'все: белый моргает раз в секунду', 200, '–'],
  ['11', 8, 66, 'Круг площадки и чистая полоса подлёта', 'пилот и тот, кто идёт пешком', 300, '3 м'],
  ['12', 60, -36, 'Поле панелей: ток есть и при отключении', 'слесарь: не резать кабель', 10, '10 см'],
  ['13', 73.5, 66, 'Полоса забоя: камень скатывается сюда', 'старатель с ручным буром', 15, '–'],
];
const K = 4.9, s = new Sheet({ w: 1900, h: 1330, name: 'sheet-3-rudny.svg', k: K, x0: 80, z0: 66, dx: 14, dy: 76, colours: Object.fromEntries(Object.entries(P).map(([k, p]) => [k, p[2]])), title: 'Лист 3. Рудник «Рудный-7»: территория и тревога', sub: 'Стены, доки, копёр и вал кратера стоят по данным игры. Пути домой, метки и счёт тревоги добавлены. Север сверху, клетка 10 м.' });
for (let x = -70; x <= 100; x += 10) s.line([[x, -64], [x, 112]], { c: '#dcd8ce', w: 0.7 }); for (let z = -60; z <= 110; z += 10) s.line([[-78, z], [106, z]], { c: '#dcd8ce', w: 0.7 });
for (const f of base.floors.slice(0, 2)) s.rect(f.min, f.max, { f: '#ece8df' }); for (const [a, b, c, d] of more.paved) s.rect([a, b], [c, d], { f: C.yard });
s.lane([[106, 35], [51, 35], [49, 60], [38.5, 76], [38.5, 88], [48, 93], [57, 92], [59.5, 84], [59.5, 58], [62, 42], [104, 39]], 20); s.lane([[49, 60], [49, 88], [59, 95], [68, 92], [70, 84], [70, 58], [72, 45], [84, 40]], 18);
s.rect([61.5, 45], [68.5, 88], { f: 'url(#h)', o: 0.5 }); s.rect([44.5, 41.5], [52, 46], { f: 'url(#h)', o: 0.8 }); s.rect([72, 58], [78, 94], { f: 'url(#h)', o: 0.5 });
const part = (ids, o) => ids.forEach(i => s.solid(S['outpost_s' + i], o)), dark = { f: '#aeb8c0', l: C.ink, w: 1.2 }, over = { f: '#59636d', o: 0.45 };
part([19, 20, 21, 22, 24, 25, 26, 27, 28], dark); part([35, 36, 37, 38], { f: C.ink }); part([40, 41, 42, 51], { f: C.steel, l: C.soft }); part([44], dark); part([57, 58], { f: C.rock, l: '#9b8f78' }); part([52, 53, 54, 55, 56], { f: '#dfe9ef', l: C.soft }); for (let i = 59; i <= 90; i += 2) part([i], { f: '#38506b' }); part([45, 46, 29, 32], over);
s.solid(S.outpost_s43, { f: '#7a4f9a', l: C.ink, w: 2 }); s.rect([-10, -25], [10, -7.5], { f: '#fff', l: C.ink, w: 2.4 }); s.rect([-1.2, -9.4], [1.2, -7.2], { f: '#4b8b3b' }); for (const i of [1, 2]) s.solid(S['outcrop_' + i], { f: '#b98b6a', l: '#7d5338' }); s.solid(S.ore_hopper, { f: C.ink }); s.rect([52.3, 47], [54.8, 56.1], { f: '#b98b6a', l: C.ink });
s.rect([-11, 51], [11, 81], { f: '#fff', l: C.ink, w: 1.4 }); s.circle(0, 66, 9, { l: C.soft }); for (const x of [59.5, 70]) s.rect([x - 1.4, 61.5], [x + 1.4, 70.5], { f: '#fff', l: C.ink, w: 1.6 }); s.rect([54.4, 72], [57.2, 108], { f: '#fff', l: C.ink, w: 1.4 }); s.at(55.8, 111, '«Обоз», 36 м', { s: 12, a: 'middle' });
s.line([[36.6, 20], [44, 30], [52, 47]], { c: C.red, w: 4, d: '8 6' }); s.at(38, 24, 'ленты нет: 30 м', { s: 12, c: C.red }); s.circle(-18, -2, 1.4, { f: C.ink }); for (const m of ['mast_ore', 'mast_road', 'mast_cars', 'mast_walk_1']) s.circle((S[m].min[0] + S[m].max[0]) / 2, (S[m].min[2] + S[m].max[2]) / 2, 0.8, { f: C.ink });
for (const [x, z, t, o] of [[0, -16, 'Командный модуль', { b: 1, a: 'middle', s: 13 }], [8, -57, `копёр ${frame} м`, { b: 1, a: 'middle', s: 13 }], [30, -60, 'подъём', { a: 'middle', s: 12 }], [-22.4, 37.4, '', {}], [-22.5, 10, 'бункеры', { a: 'middle', s: 12 }], [-22.5, 14, 'и дробилка', { a: 'middle', s: 12 }], [30.3, 14, 'штабель', { a: 'middle', s: 12 }], [20.5, -16, 'склад', { a: 'middle', s: 12 }], [-20.5, -16, 'ток', { a: 'middle', s: 12 }], [-41, 31, 'баки', { a: 'middle', s: 12 }], [-50, -38, 'отвал', { a: 'middle', s: 12 }], [60, -53, 'поле панелей', { a: 'middle', s: 12 }], [0, 85, 'площадка', { a: 'middle', s: 12 }], [87, 76, 'выход жилы', { a: 'middle', s: 12 }], [92, 48, 'Рудная → «Горн»', { a: 'middle', s: 12 }]]) if (t) s.at(x, z, t, o);
s.walks(P); s.marks(M);
{ // the section through the crater: who sees whom
  const bx = 14, by = 1276, kx = 926 / 470, kz = 2.6, x0 = 60, px = m => bx + (m + x0) * kx, py = h => by - h * kz; s.text(28, 976, 'Разрез через вал: что видно с мачты и с копра', { s: 18, b: 1 }); s.text(28, 995, 'По высоте в полтора раза растянуто. Вал 15 м, гребень в 166 м от середины.', { c: C.soft });
  s.path([[px(-60), py(0)], [px(118), py(0)], [px(130), py(3)], [px(150), py(11)], [px(166), py(15)], [px(180), py(12)], [px(210), py(0)], [px(410), py(0)], [px(410), by + 14], [px(-60), by + 14]], { f: C.rock, z: 1 });
  s.path([[px(166), py(0.6)], [px(166), py(15)], [px(blind(mast)), py(0)]], { f: '#b5362b', o: 0.22, z: 1 }); s.path([[px(-18), py(mast)], [px(166), py(15)], [px(blind(mast)), py(0)]], { c: C.red, w: 1.6, d: '7 5' }); s.path([[px(8), py(frame)], [px(166), py(15)], [px(166 + N.blind_frame), py(0)]], { c: '#7a4f9a', w: 1.6 });
  s.raw(px(-18) - 2, py(mast), 4, mast * kz, { f: C.ink }); s.raw(px(2), py(frame), 12 * kx, frame * kz, { f: '#7a4f9a', o: 0.8 }); s.text(px(-22), py(mast) - 6, `мачта ${mast} м`, { a: 'middle' }); s.text(px(36), py(frame) + 12, `копёр ${frame} м`, {}); s.raw(px(250), py(2.4), 3.9 * kx, 2.4 * kz, { f: C.red }); s.text(px(256), py(17), `мёртвая полоса ${n(N.blind_mast)} м`, { c: C.red, b: 1 }); s.text(px(256), py(11.5), `с копра ${n(N.blind_frame)} м`, { c: '#7a4f9a', b: 1 });
  s.raw(px(76), py(2), 3, 2 * kz, { f: '#b4561f' }); s.text(px(77), py(5), 'забойщик', { s: 12, a: 'middle' });
}
s.column(1000, 96, 104); s.head('За обычные сутки'); s.words([`Отдаёт ${n(N.fe)} т железной руды и ${n(N.ti)} т титановой. «Обоз» приходит ${n(N.oboz)} раз, «Вол» ${n(N.ox)}. Доки заняты на ${n(N.dock * 100)} %.`, 'Руду поднимает копёр. Лента несёт её на запад, в дробилку, а грузят на востоке. Между штабелем и доками ленты нет.']);
s.head('Кому сколько идти до двери, когда воет сирена'); s.who(P, V);
s.head('Кто успевает'); s.pairs([['Едут открыто', `машины видно за три километра, это ${n(N.open)} с. Успевают все, если кто-то смотрит`], ['Ждали за валом', `с мачты их не видно: мёртвая полоса ${n(N.blind_mast)} м. До двора им ${n(N.hidden)} с, из двора успевает один слесарь`], ['Глаз на копре', `мёртвой полосы остаётся ${n(N.blind_frame)} м: спрятаться почти негде`], ['«Кордон»', `${n(N.cordon)} с со сборами. Налёт длится ${n(N.loot)} с: приедут к пустому двору. Поэтому рудник не защищают, а отбивают`], ['Смена', `людей ${folk}, на три смены с выходными нужно ${need}. Смотреть с копра некому`]], 130); s.head('Если рудник захвачен'); s.pairs([['Печь титана', 'гаснет на вторые–пятые сутки: руда в запасе «Горна» кончилась, замены ей нет'], ['Печь железа', 'идёт на треть: её кормит каторга «Тишина», которую гонят сверх нормы'], ['«Ворота»', 'до десяти суток не замечают; через две недели сплава меньше чем на день, на шестнадцатые сутки встают стапели'], ['Держат', 'в среднем три-четыре дня, пока у «Кордона» не наберётся 2,5 т зарядов']], 130);
s.head('Метки: что говорит, кто читает, с какого расстояния'); s.legend(M);
s.save(url('sheet-3-rudny.svg'), 'Лист 3. Рудник «Рудный-7»: план, пути домой по тревоге, метки и разрез через вал кратера');
