// The count behind the drawing of the new automatic rifle (docs/design/things/rifle.md). Run: node count.mjs
// [data] from the game or a source, [guess] ours. Nothing here is read by the game.
const f = (x, n = 1) => x.toFixed(n).replace('.', ','), say = (...a) => console.log(...a);
const G = 1.62, SB = 5.67e-8;
const R = {bullet: 6.5e-3, v: 800, charge: 1.9e-3, gas: 1400, rpm: 650, mag: 40, round: 16.5e-3, magEmpty: 0.19, gun: 3.9}; // 6.5 Grendel, 100 gr: 25-30 gr of powder, 786 m/s [data, Barnes]; gas speed [guess]
const MAN = {man: 80, suit: 45, load: 12}; // [guess]
say('1. Полёт. 300 м:', f(300 / R.v, 2), 'с, «Вол» на 72 км/ч уходит на', f(20 * 300 / R.v), 'м; было при 280 м/с:', f(300 / 280, 2), 'с и', f(20 * 300 / 280), 'м');
const p = R.bullet * R.v + R.charge * R.gas, gun = R.gun + R.magEmpty + R.mag * R.round, M = MAN.man + MAN.suit + MAN.load + gun, n = R.rpm / 60;
say('2. Отдача. Один выстрел', f(p), 'Н·с, из них газ', f(R.charge * R.gas), '; оружие с магазином', f(gun), 'кг; стрелок со всем', f(M, 0), 'кг, на Луне это', f(M * G, 0), 'Н');
for (const [name, k] of [['без тормоза', 1], ['с тормозом, минус 40 % [догадка]', 0.6]]) {
  const F = p * k * n, stand = F * 1.4, hold = M * G * 0.35, kneel = F * 0.95, holdK = M * G * 0.45; // height of the shoulder and half of the footprint, metres [guess]
  say('   ', name + ':', 'средняя сила очереди', f(F, 0), 'Н; стоя опрокидывает', f(stand, 0), 'Н·м, держит', f(hold, 0), '; с колена', f(kneel, 0), 'против', f(holdK, 0));
  const arm = 1.4, I = M * 0.95 ** 2 * 1.25; let t = 0, w = 0, a = 0; const dt = 1e-3; // a body tipping over its heel until the weight is over it
  while (t < 5) { const m = F * arm - M * G * 0.35 * Math.max(0, 1 - a / 0.35); w += m / I * dt; if (w < 0) w = 0; a += w * dt; t += dt; if (a > 0.12) break; }
  say('    ', t < 5 ? `стоя заваливается на 7° через ${f(t, 1)} с, это ${Math.round(t * n)} выстрелов` : 'стоя не заваливается');
}
const Q = R.charge * 3.9e6, toBarrel = 0.18 * Q, mB = 0.85, c = 480, area = 0.050, eps = 0.85, T0 = 293; // powder 3.9 MJ/kg [data], share to the barrel, mass, ribbed area [guess]
const heat = k => T0 + k * toBarrel / (mB * c), cool = (T, to) => { let t = 0; while (T > to) { T -= eps * SB * area * (T ** 4 - 250 ** 4) / (mB * c); t++; } return t; };
say('3. Тепло. Порох', f(Q / 1000), 'кДж, стволу', f(toBarrel / 1000, 2), 'кДж: +', f(toBarrel / (mB * c)), '° на выстрел');
for (const k of [1, 2, 3, 4]) say('    магазинов', k, ': ствол', f(heat(k * R.mag) - 273, 0), '°C; остывает до 113 °C за', f(cool(heat(k * R.mag), 386) / 60), 'мин, если только светит в небо');
say('    113 °C достигает на выстреле', Math.ceil((386 - T0) / (toBarrel / (mB * c))));
say('4. Магазин на', R.mag, ':', f(R.magEmpty + R.mag * R.round, 2), 'кг, пуст за', f(R.mag / n), 'с');
const load = 6, men = 26, need = men * load * R.mag, crate = 700; say('5. Снабжение. Патруль', men, 'человек по', load, 'магазинов:', need, 'патронов,', f(need * R.round, 0), 'кг. Ящик «Вола» с', crate, 'кг патронов:', Math.round(crate / R.round), 'штук, это', f(crate / R.round / need), 'полных раздач');
const L = {butt: -300, bare: -118, front: 232, barrel: 560}; say('6. Длина. В бою', (L.barrel - L.butt) / 10, 'см; без ствола и с задвинутым прикладом', (L.front - L.bare) / 10, 'см, в рюкзак входит 56');
const T = {'проверить патроны': 1.0, 'сменить магазин, патрон в стволе': 2.6, 'сменить магазин, пусто: ещё сбросить затвор': 3.1, 'осечка: хлопнуть, передёрнуть': 1.6, 'сменить ствол с колена': 6.0, 'задвинуть приклад': 0.8}; say('7. Руки [догадка]:', Object.entries(T).map(([k, v]) => `${k} ${f(v)} с`).join('; '));
