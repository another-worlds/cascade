// Проба 5, цена: сколько стоит городу говорить о себе правду?
// Дерево каскада: город → корпус → этаж → комната → машина → деталь, миллион вещей. У каждой три суммы:
// масса, тепло, мощность. Перемена в детали поднимается до города одной дорогой вверх.
// Условие, записанное до запуска: 10 000 перемен и взгляд 1 000 наблюдателей укладываются в 5 мс такта.
const wide = [1, 250, 10, 10, 8, 5], level = [], start = []; let n = 0;
for (let l = 0, c = 1; l < wide.length; l++) { c *= wide[l]; start.push(n); for (let i = 0; i < c; i++) level.push(l); n += c; }
const up = new Int32Array(n).fill(-1); for (let l = 1; l < wide.length; l++) { const a = start[l], b = l + 1 < wide.length ? start[l + 1] : n; for (let i = a; i < b; i++) up[i] = start[l - 1] + Math.floor((i - a) / wide[l]); }
const S = [0, 1, 2].map(() => new Float64Array(n)), leaf0 = start.at(-1), leaves = n - leaf0; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const time = (name, f, k = 20) => { f(); const T = []; for (let i = 0; i < k; i++) { const t = performance.now(); f(); T.push(performance.now() - t); } T.sort((a, b) => a - b); console.log(`${name}: ${T[k >> 1].toFixed(2)} мс`); };
console.log(`вещей ${n}, деталей ${leaves}`);
time('10 000 перемен, каждая поднимается до города', () => { for (let i = 0; i < 1e4; i++) { let k = leaf0 + Math.floor(rnd() * leaves); const d = rnd() - 0.5; while (k >= 0) { S[0][k] += d; S[1][k] += d; S[2][k] += d; k = up[k]; } } });
const eyes = Array.from({length: 1000}, () => [rnd() * 23e3, rnd() * 23e3]), at = Array.from({length: wide[1]}, () => [rnd() * 23e3, rnd() * 23e3]); let seen = 0;
time('1 000 наблюдателей смотрят на 250 корпусов целиком', () => { for (const [x, z] of eyes) for (let b = 0; b < at.length; b++) { const p = 1e5 + Math.abs(S[1][start[1] + b]); if (p / ((x - at[b][0]) ** 2 + (z - at[b][1]) ** 2) > 0.02) seen++; } });
time('те же наблюдатели смотрят на каждую вещь отдельно (один такт)', () => { for (const [x, z] of eyes.slice(0, 20)) for (let i = 0; i < n; i++) { const b = i % 250; if ((1 + S[1][i]) / ((x - at[b][0]) ** 2 + (z - at[b][1]) ** 2) > 0.02) seen++; } }, 3);
console.log('последняя строка посчитана для 20 наблюдателей: для 1 000 умножить на 50'); void seen;
