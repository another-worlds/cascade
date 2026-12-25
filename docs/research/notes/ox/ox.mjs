// The drawing of the hauler «Вол», counted. Shape and numbers come from the gameplay branch
// (apps/mvp/vehicles/truck.mjs, crates/cascade-core/data/mvp-region.json, commit 661453f5), read only.
// Limits: limits.md, written before this file. Run: node docs/research/notes/ox/ox.mjs
// What is marked «guess» is an estimate of ours, not a number of the game.
const g = 1.62, SB = 5.670e-8, SUN = 1361;
const f = (x, n = 2) => Number(x).toFixed(n);
const out = [];
const say = (id, ok, text) => out.push(`${ok === null ? '??' : ok ? 'ok' : 'NO'}  ${id}  ${text}`);

// The game's numbers.
const T = {mass: 7600, len: 9, wid: 2.8, hei: 3.3, road: 20, accel: 2.4, brake: 6, grip: 4.2, km: 60, wheelX: 1.18, axles: [-3.1, 1.0, 2.6]};
const CELL = 1.25, SCU = CELL ** 3, UNITS = 6, KG = {water: 800, ice: 700, metal: 1000, ore: 1200, food: 250};
const cellsZ = [0.1, 1.45, 2.8], cellY = 2.03;

// 1. The tank: section and rings as in truck.mjs, tank().
const y = 1.40, z0 = -0.58, z1 = 3.5, hx = 1.24, hy = 0.84, rr = 0.52, cy = y + 0.86;
const area = 4 * hx * hy - (4 - Math.PI) * rr * rr;
const rings = [[z0 + 0.10, 0.80], [z0 + 0.13, 0.90], [z0 + 0.22, 0.975], [z0 + 0.36, 1], [z1 - 1.02, 1], [z1 - 0.88, 0.975], [z1 - 0.79, 0.90], [z1 - 0.76, 0.80]];
let vol = 0;
for (let i = 0; i + 1 < rings.length; i++) { const [a, k] = rings[i], [b, m] = rings[i + 1]; vol += area * (b - a) * (k * k + k * m + m * m) / 3; }
const signVol = UNITS * SCU, water = Math.min(vol, signVol) * 1000;
say('В-1а', Math.abs(vol / signVol - 1) <= 0.15, `бак по форме ${f(vol, 1)} м³, по надписи «6 SCU» ${f(signVol, 1)} м³ (1 SCU = ${f(SCU)} м³): расходятся на ${f(Math.abs(vol / signVol - 1) * 100, 0)} %`);
say('В-1б', Math.abs(UNITS * KG.water / water - 1) <= 0.15, `вода в игре весит ${UNITS * KG.water} кг, а ${f(water / 1000, 1)} м³ воды это ${f(water, 0)} кг: в ${f(water / (UNITS * KG.water), 1)} раза больше`);

// 2. Axles. Empty centre of mass: guess, from the places of the big parts.
const emptyZ = -1.0, emptyY = 1.30, rear = (T.axles[1] + T.axles[2]) / 2, base = rear - T.axles[0];
const loads = {пустой: [0, 0, 1], руда: [UNITS * KG.ore, (cellsZ[0] + cellsZ[1] + cellsZ[2]) / 3, cellY], 'вода по-настоящему': [water, (rings[0][0] + rings.at(-1)[0]) / 2, cy]};
const tip = {};
for (const [name, [m, z, h]] of Object.entries(loads)) {
  const M = T.mass + m, front = (T.mass * (rear - emptyZ) + m * (rear - z)) / base / M, H = (T.mass * emptyY + m * h) / M;
  tip[name] = {M, H, a: g * T.wheelX / H};
  say('В-2', name === 'пустой' ? null : front >= 0.2 && front <= 0.5, `${name}: всего ${f(M, 0)} кг, на передней оси ${f(front * 100, 0)} %, центр масс на высоте ${f(H)} м`);
}

// 3. Tipping: the sideways pull that lifts the inner wheels, against the grip that the game allows.
for (const [name, t] of Object.entries(tip)) {
  const R = T.road ** 2 / T.grip, v = Math.sqrt(t.a * R);
  say('В-3', t.a >= T.grip, `${name}: ложится набок при ${f(t.a)} м/с², игра разрешает ${T.grip}; поворот радиусом ${f(R, 0)} м, который игра даёт на 72 км/ч, честно проходится на ${f(v * 3.6, 0)} км/ч`);
}
const need = T.grip * tip['руда'].H / g;
say('В-3', null, `чтобы держать ${T.grip} м/с² с рудой, полуколея нужна ${f(need)} м, то есть машина шириной около ${f(need * 2 + 0.4, 1)} м`);

// 4. Grip: friction of a wheel on dust and on a rolled road (guess 0.6 and 0.8), the limit asks 1.0.
for (const mu of [0.6, 0.8, 1.0]) out.push(`    В-4  μ ${mu}: тормоз ${f(mu * g)} м/с², путь с 72 км/ч ${f(T.road ** 2 / 2 / (mu * g), 0)} м, разгон до 72 км/ч ${f(T.road / (mu * g), 0)} с`);
say('В-4', T.brake <= g && T.accel <= g, `игра: тормоз ${T.brake}, разгон ${T.accel}, путь ${f(T.road ** 2 / 2 / T.brake, 0)} м; даже при μ 1,0 колёса дают ${f(g)} м/с²`);

// 5. Heat. Rolling resistance on a rolled road and on dust: guess 0.05 and 0.15.
const M = tip['руда'].M, eff = 0.87; // battery to wheel, guess
const power = (crr, slope) => M * g * (crr + slope) * T.road;
const cases = {'ровная укатанная дорога': [0.05, 0], 'подъём 5 %': [0.05, 0.05], 'целина': [0.15, 0]};
const sky = (K, a, e = 0.88) => e * SB * K ** 4 - a * SUN;           // a plate that faces the sky under a high sun
const side = (K, a, e = 0.88) => e * SB * K ** 4 - e * 0.5 * SB * 380 ** 4; // a plate that faces sideways: half of its view is hot ground, no sun
for (const [name, [c, s]] of Object.entries(cases)) {
  const P = power(c, s), heat = P / eff - P, body = heat * 0.45 + 800; // guess: half of the losses in the body, the rest in the hubs; 800 W cab and electronics
  out.push(`    В-5  ${name}: на колёсах ${f(P / 1000, 0)} кВт, тепла всего ${f(heat / 1000, 1)} кВт, в кузове ${f(body / 1000, 1)} кВт; лицом в небо при 330 К нужно ${f(body / sky(330, 0.15), 1)} м², при 360 К ${f(body / sky(360, 0.15), 1)} м²`);
}
const wing = 0.638 * 0.672, top = 1.96 * 1.27 * 0.75, heatFlat = (power(0.05, 0) / eff - power(0.05, 0)) * 0.45 + 800;
say('В-5', wing * side(330, 0) >= heatFlat, `радиатор «Вола» это крыло в левом борту, не больше ${f(wing)} м²; боком при 330 К он отдаёт ${f(side(330, 0), 0)} Вт/м² (лунный день, грунт 380 К), лицом в небо ${f(sky(330, 0.15), 0)} Вт/м²`);
say('В-5', null, `сейчас он отдаёт ${f(wing * side(330, 0), 0)} Вт, рёбра на крыше блока ещё ${f(12 * 0.7 * 0.05 * sky(330, 0.15), 0)} Вт, а на ровной дороге нужно ${f(heatFlat, 0)} Вт`);
say('В-5', null, `верх блока за кабиной даёт около ${f(top, 1)} м², крыша кабины ещё ${f(1.84 * 1.3, 1)} м²: вместе ${f((top + 1.84 * 1.3) * sky(360, 0.15) / 1000, 1)} кВт при 360 К`);
const trip = T.km * 1000 / T.road, Q = heatFlat * trip;
say('В-5', null, `цистерна может греть воду: за ${f(trip / 60, 0)} минут пути ${f(Q / 1e6, 0)} МДж, это ${f(Q / water / 4186, 1)} градуса на полный бак`);

// 6. Charge for 60 km. The bay: the drawer is 0.62 × 0.67 m in the face, up to 0.9 m deep (guess).
const bay = 0.62 * 0.67 * 0.9, dens = 500 * 3.6e3 * 1000; // 500 Wh per litre, cells of our days
for (const c of [0.05, 0.15]) { const E = M * g * c * T.km * 1000 / eff + 800 * trip + 6 * 0.5 * M * T.road ** 2 * 0.4; say('В-6', E / dens <= bay, `60 км при сопротивлении ${c}: ${f(E / 3.6e6, 0)} кВт·ч, батарея ${f(E / dens * 1000, 0)} л и ${f(E / 3.6e6 / 0.25, 0)} кг (на Луне весит как ${f(E / 3.6e6 / 0.25 * g / 9.81, 0)} кг), отсек ${f(bay * 1000, 0)} л`); }

// 7. The cab under pressure.
const door = 1.5 * 1.75 * 0.85, p = 40000, cab = 2.4 * 1.65 * 2.2 * 0.85, air = p * cab / (260 * 293), bottles = 2 * Math.PI * 0.1 ** 2 * 0.88 * 0.9;
out.push(`    каб  дверь ${f(door, 1)} м², 40 кПа давят на неё наружу с силой ${f(door * p / 1000, 0)} кН, как ${f(door * p / 9810, 0)} т на Земле`);
out.push(`    каб  воздуха в кабине ${f(air, 1)} кг, столько уходит за один выход; в двух баллонах при 300 атм ${f(bottles * 30e6 / (260 * 293), 0)} кг, это ${f(bottles * 30e6 / (260 * 293) / air, 0)} выходов`);

// 8. The side of mending. Traffic keeps right: driver.mjs, convoy.rs.
const nodes = {батарея: 'право', охладитель: 'лево', 'блок тяги': 'лево', 'бортовой блок': 'корма слева', 'привод руля': 'лоб', ступицы: 'оба борта'};
for (const [n, s] of Object.entries(nodes)) say('В-7', !s.includes('лево') && !s.includes('слева'), `${n}: ${s}`);

// 9. The open side against the locker under the bed (both judges of the first blind round saw it). truck.mjs: side leaf 0.34 m, hinge at 1.28, 172°.
const drop = 1.28 - 0.34 * Math.cos(8 * Math.PI / 180), handleY = 1.03, wheelTop = 1.24;
say('ящик', drop > handleY, `откинутый борт свисает до ${f(drop)} м, ручка ящика под платформой на ${f(handleY)} м, верх колеса на ${f(wheelTop)} м`);

// 10. Three crates in a row against two leaves of the side.
const joint = 1.465, mid = [1.45 - 0.625, 1.45 + 0.625];
say('борт', joint < mid[0] || joint > mid[1], `стык двух створок на z ${f(joint)}, средний ящик занимает ${f(mid[0])}…${f(mid[1])}: чтобы снять его вбок, открывают обе`);

// 11. Dust closes the radiator on the move (the Apollo rover drove with the covers shut): the battery keeps the heat, the stop gives it back.
const cellKg = 286, keep = cellKg * 1000 * 25, plate = top + 1.84 * 1.3, back = plate * sky(330, 0.15); // 1 kJ per kg and degree, 25 degrees allowed: guess
say('пыль', null, `за рейс ${f(Q / 1e6, 1)} МДж, батарея ${cellKg} кг держит ${f(keep / 1e6, 1)} МДж при нагреве на 25 градусов; на стоянке плиты ${f(plate, 1)} м² отдают это за ${f(Q / back / 60, 0)} минут`);

// 12. Angles against the main sample (HEMTT M978: 41 in front, 45 behind).
const deg = (y, z) => Math.atan2(y, z) * 180 / Math.PI;
out.push(`    угол  спереди ${f(deg(0.78, 4.60 - 3.72), 0)}°, сзади по балке ${f(deg(0.76, 4.42 - 3.22), 0)}°, а по ступеньке ${f(deg(0.44, 4.42 - 3.22), 0)}°; у HEMTT 41° и 45°`);

// 13. Letters: ANSI Z535.4, far reading. Good light: feet / 28.6 inches; poor: feet * 0.084 inches.
const good = (m) => m / 0.3048 / 28.6 * 25.4, poor = (m) => m / 0.3048 * 0.084 * 25.4, from = (mm) => [mm / 25.4 * 28.6 * 0.3048, mm / 25.4 / 0.084 * 0.3048];
out.push(`    буква  чтобы прочесть с 200 м, нужны цифры ${f(good(200) / 10, 0)}–${f(poor(200) / 10, 0)} см; на борт входит 30 см, их читают с ${from(300).reverse().map((q) => f(q, 0)).join('–')} м; для 10 м нужны ${f(good(10), 0)}–${f(poor(10), 0)} мм`);

console.log(out.join('\n'));
